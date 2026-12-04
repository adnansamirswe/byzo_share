import type { RelayPayload, SignalPayload } from "@/lib/signaling-client/types";
import type {
  ConnectionPath,
  IncomingTransferRequest,
  TransferFileItem,
  TransferSession,
} from "@/store/use-share-store";
import {
  getRtcConfiguration,
  inspectConnectionPath,
} from "./ice-config";
import {
  BUFFER_HIGH_WATER,
  BUFFER_LOW_THRESHOLD,
  CHUNK_SIZE,
  DataChannelControlSchema,
  generateImageThumbnail,
  type DataChannelControlMessage,
} from "./protocol";
import {
  createDiskSink,
  type FileStreamSink,
  type PreparedSaveTargets,
} from "./disk-writer";
import { transferWakeLock } from "./wake-lock";
import {
  decryptBuffer,
  decryptText,
  deriveSharedAesKey,
  encryptBuffer,
  encryptText,
  generateEcdhKeyPair,
} from "./e2e-relay";

const WEBRTC_DIRECT_TIMEOUT_MS = 5_500;
const RELAY_HANDSHAKE_TIMEOUT_MS = 10_000;
const RELAY_WINDOW_SIZE = 8;

export interface WebRtcManagerCallbacks {
  getSelfPeerId: () => string | null;
  getPeerName: (peerId: string) => string;
  getPeerColor: (peerId: string) => string;
  resolveLivePeerId: (peerId: string, fallbackPeerName: string) => string | null;
  sendSignal: (toPeerId: string, payload: SignalPayload) => void;
  sendRelay: (toPeerId: string, payload: RelayPayload) => void;
  onConnectionPathChange: (peerId: string, path: ConnectionPath) => void;
  onTransferUpsert: (session: TransferSession) => void;
  onTransferUpdate: (id: string, patch: Partial<TransferSession>) => void;
  onIncomingRequest: (req: IncomingTransferRequest | null) => void;
  onTextReceived: (peerId: string, id: string, text: string) => void;
  onToast: (kind: "success" | "error" | "info", message: string) => void;
}

interface PeerConnectionEntry {
  peerId: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  signalChain: Promise<void>;
  openWaiters: Array<{
    resolve: (dc: RTCDataChannel) => void;
    reject: (err: Error) => void;
  }>;
  connectionPath: ConnectionPath;
}

interface RelayPeerSession {
  peerId: string;
  keyPairPromise: Promise<{ keyPair: CryptoKeyPair; publicJwkJson: string }> | null;
  sentPub: boolean;
  aesKey: CryptoKey | null;
  readyWaiters: Array<{
    resolve: (key: CryptoKey) => void;
    reject: (err: Error) => void;
  }>;
  relayChain: Promise<void>;
  ackWaiters: Map<string, { ackedSeq: number; notify: () => void }>;
}

interface ActiveTransport {
  mode: "webrtc" | "relay";
  dc?: RTCDataChannel;
  aesKey?: CryptoKey;
}

interface OutgoingTransferJob {
  transferId: string;
  peerId: string;
  peerName: string;
  files: File[];
  fileItems: TransferFileItem[];
  totalBytes: number;
  cancelled: boolean;
  started: boolean;
}

interface IncomingTransferJob {
  transferId: string;
  peerId: string;
  files: TransferFileItem[];
  totalBytes: number;
  targets: PreparedSaveTargets;
  activeSink: FileStreamSink | null;
  activeFileIndex: number;
  transferredBytes: number;
  startedAt: number;
  lastTickAt: number;
  lastTickBytes: number;
  ewmaSpeedBps: number;
  writeChain: Promise<void>;
  cancelled: boolean;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().slice(0, 16);
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export class WebRtcManager {
  private callbacks: WebRtcManagerCallbacks;
  private peers = new Map<string, PeerConnectionEntry>();
  private relays = new Map<string, RelayPeerSession>();
  private outgoingJobs = new Map<string, OutgoingTransferJob>();
  private pendingIncomingOffers = new Map<string, IncomingTransferRequest>();
  private activeIncomingJobs = new Map<string, IncomingTransferJob>();

  constructor(callbacks: WebRtcManagerCallbacks) {
    this.callbacks = callbacks;
  }

  handleSignal(fromPeerId: string, payload: SignalPayload): Promise<void> {
    const entry = this.getOrCreateEntry(fromPeerId, false);
    entry.signalChain = entry.signalChain
      .then(() => this.processSignal(entry, fromPeerId, payload))
      .catch(() => {
        // Keep queue alive for subsequent signals
      });
    return entry.signalChain;
  }

  handleRelay(fromPeerId: string, payload: RelayPayload): Promise<void> {
    if (payload.kind === "relay-ack") {
      const relay = this.relays.get(fromPeerId);
      const tracker = relay?.ackWaiters.get(payload.transferId);
      if (tracker && payload.seq > tracker.ackedSeq) {
        tracker.ackedSeq = payload.seq;
        tracker.notify();
      }
      return Promise.resolve();
    }

    const relay = this.getOrCreateRelay(fromPeerId);
    relay.relayChain = relay.relayChain
      .then(() => this.processRelay(relay, fromPeerId, payload))
      .catch(() => {
        // Keep relay queue alive
      });
    return relay.relayChain;
  }

  private async processSignal(
    entry: PeerConnectionEntry,
    fromPeerId: string,
    payload: SignalPayload,
  ): Promise<void> {
    if (entry.pc.signalingState === "closed") return;
    const selfId = this.callbacks.getSelfPeerId() ?? "";
    const polite = selfId < fromPeerId;

    try {
      if (payload.kind === "offer") {
        const offerCollision =
          entry.makingOffer || entry.pc.signalingState !== "stable";
        entry.ignoreOffer = !polite && offerCollision;
        if (entry.ignoreOffer) return;

        if (offerCollision) {
          await entry.pc.setLocalDescription({ type: "rollback" });
        }

        await entry.pc.setRemoteDescription({
          type: "offer",
          sdp: payload.sdp,
        });
        await this.flushPendingCandidates(entry);

        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        if (entry.pc.localDescription?.sdp) {
          this.callbacks.sendSignal(fromPeerId, {
            kind: "answer",
            sdp: entry.pc.localDescription.sdp,
          });
        }
      } else if (payload.kind === "answer") {
        if (entry.pc.signalingState !== "have-local-offer") return;
        await entry.pc.setRemoteDescription({
          type: "answer",
          sdp: payload.sdp,
        });
        await this.flushPendingCandidates(entry);
      } else if (payload.kind === "ice-candidate") {
        if (entry.ignoreOffer) return;
        if (entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(payload.candidate);
        } else {
          entry.pendingCandidates.push(payload.candidate);
        }
      }
    } catch {
      // Recoverable negotiation error; relay fallback covers blocked NAT
    }
  }

  private async processRelay(
    relay: RelayPeerSession,
    fromPeerId: string,
    payload: RelayPayload,
  ): Promise<void> {
    if (payload.kind === "ecdh-pub") {
      if (!relay.keyPairPromise) {
        relay.keyPairPromise = generateEcdhKeyPair();
      }
      const { keyPair, publicJwkJson } = await relay.keyPairPromise;
      if (!relay.sentPub) {
        relay.sentPub = true;
        this.callbacks.sendRelay(fromPeerId, {
          kind: "ecdh-pub",
          jwk: publicJwkJson,
        });
      }

      const aesKey = await deriveSharedAesKey(keyPair.privateKey, payload.jwk);
      relay.aesKey = aesKey;
      this.callbacks.onConnectionPathChange(fromPeerId, "relayed");

      const waiters = relay.readyWaiters.splice(0, relay.readyWaiters.length);
      for (const waiter of waiters) {
        waiter.resolve(aesKey);
      }
      return;
    }

    if (!relay.aesKey) return;

    if (payload.kind === "enc-control") {
      const plaintext = await decryptText(
        relay.aesKey,
        payload.iv,
        payload.data,
      );
      this.handleControlMessage(fromPeerId, plaintext);
      return;
    }

    if (payload.kind === "enc-chunk") {
      const plainBuffer = await decryptBuffer(
        relay.aesKey,
        payload.iv,
        payload.data,
      );
      this.handleBinaryChunk(fromPeerId, plainBuffer);
      // Send ACK every 2 chunks (and seq 0) for fast sliding-window flow control
      if (payload.seq === 0 || payload.seq % 2 === 1) {
        this.callbacks.sendRelay(fromPeerId, {
          kind: "relay-ack",
          transferId: payload.transferId,
          seq: payload.seq,
        });
      }
    }
  }

  async sendFiles(peerId: string, files: File[]): Promise<string | null> {
    if (files.length === 0) return null;

    const transferId = makeId();
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

    const fileItems: TransferFileItem[] = await Promise.all(
      files.map(async (file) => ({
        id: makeId(),
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        thumbnailUrl: await generateImageThumbnail(file),
      })),
    );

    const peerName = this.callbacks.getPeerName(peerId);
    const job: OutgoingTransferJob = {
      transferId,
      peerId,
      peerName,
      files,
      fileItems,
      totalBytes,
      cancelled: false,
      started: false,
    };
    this.outgoingJobs.set(transferId, job);

    const existingPath = this.getKnownPath(peerId);

    this.callbacks.onTransferUpsert({
      id: transferId,
      peerId,
      peerName,
      direction: "outgoing",
      files: fileItems,
      totalBytes,
      transferredBytes: 0,
      currentFileIndex: 0,
      speedBps: 0,
      etaSeconds: 0,
      status: "pending-acceptance",
      startedAt: Date.now(),
      connectionPath: existingPath,
    });

    try {
      const transport = await this.ensureTransport(peerId);
      this.callbacks.onTransferUpdate(transferId, {
        connectionPath:
          transport.mode === "relay" ? "relayed" : this.getKnownPath(peerId),
      });

      await this.sendControlViaTransport(peerId, transport, {
        type: "transfer-offer",
        transferId,
        files: fileItems,
        totalBytes,
      });
      return transferId;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not connect to peer";
      this.callbacks.onTransferUpdate(transferId, {
        status: "failed",
        errorMessage: message,
      });
      this.callbacks.onToast("error", message);
      return null;
    }
  }

  async retryOutgoingTransfer(transferId: string): Promise<void> {
    const oldJob = this.outgoingJobs.get(transferId);
    if (!oldJob) {
      this.callbacks.onToast(
        "info",
        "Select the files again to start a fresh transfer.",
      );
      return;
    }

    const livePeerId = this.callbacks.resolveLivePeerId(
      oldJob.peerId,
      oldJob.peerName,
    );
    if (!livePeerId) {
      this.callbacks.onToast(
        "error",
        `${oldJob.peerName} is offline. Wait for it to appear on the radar and try again.`,
      );
      return;
    }

    await this.sendFiles(livePeerId, oldJob.files);
  }

  async acceptIncomingTransfer(
    transferId: string,
    targets: PreparedSaveTargets,
  ): Promise<void> {
    const req = this.pendingIncomingOffers.get(transferId);
    if (!req) return;
    this.pendingIncomingOffers.delete(transferId);
    this.callbacks.onIncomingRequest(null);

    const now = Date.now();
    const job: IncomingTransferJob = {
      transferId,
      peerId: req.peerId,
      files: req.files,
      totalBytes: req.totalBytes,
      targets,
      activeSink: null,
      activeFileIndex: 0,
      transferredBytes: 0,
      startedAt: now,
      lastTickAt: now,
      lastTickBytes: 0,
      ewmaSpeedBps: 0,
      writeChain: Promise.resolve(),
      cancelled: false,
    };
    this.activeIncomingJobs.set(transferId, job);

    this.callbacks.onTransferUpsert({
      id: transferId,
      peerId: req.peerId,
      peerName: req.peerName,
      direction: "incoming",
      files: req.files,
      totalBytes: req.totalBytes,
      transferredBytes: 0,
      currentFileIndex: 0,
      speedBps: 0,
      etaSeconds: 0,
      status: "transferring",
      startedAt: now,
      connectionPath: this.getKnownPath(req.peerId),
    });

    await transferWakeLock.acquire();

    try {
      const transport = await this.ensureTransport(req.peerId);
      await this.sendControlViaTransport(req.peerId, transport, {
        type: "transfer-accept",
        transferId,
      });
    } catch {
      await transferWakeLock.release();
      this.activeIncomingJobs.delete(transferId);
      this.callbacks.onTransferUpdate(transferId, {
        status: "failed",
        errorMessage: "Peer connection dropped before transfer started.",
      });
    }
  }

  declineIncomingTransfer(transferId: string): void {
    const req = this.pendingIncomingOffers.get(transferId);
    if (!req) return;
    this.pendingIncomingOffers.delete(transferId);
    this.callbacks.onIncomingRequest(null);

    void this.sendControlIfReady(req.peerId, {
      type: "transfer-decline",
      transferId,
    });
  }

  cancelTransfer(transferId: string): void {
    const outJob = this.outgoingJobs.get(transferId);
    if (outJob) {
      outJob.cancelled = true;
      void this.sendControlIfReady(outJob.peerId, {
        type: "transfer-cancel",
        transferId,
      });
      this.callbacks.onTransferUpdate(transferId, {
        status: "cancelled",
        errorMessage: "Cancelled",
      });
      return;
    }

    const inJob = this.activeIncomingJobs.get(transferId);
    if (inJob) {
      inJob.cancelled = true;
      void this.sendControlIfReady(inJob.peerId, {
        type: "transfer-cancel",
        transferId,
      });
      if (inJob.activeSink) {
        void inJob.activeSink.abort();
        inJob.activeSink = null;
      }
      this.activeIncomingJobs.delete(transferId);
      void transferWakeLock.release();
      this.callbacks.onTransferUpdate(transferId, {
        status: "cancelled",
        errorMessage: "Cancelled",
      });
    }
  }

  async sendText(peerId: string, text: string): Promise<boolean> {
    const trimmed = text.trim();
    if (!trimmed) return false;
    try {
      const transport = await this.ensureTransport(peerId);
      await this.sendControlViaTransport(peerId, transport, {
        type: "text-message",
        id: makeId(),
        text: trimmed.slice(0, 64_000),
      });
      this.callbacks.onToast(
        "success",
        `Sent text to ${this.callbacks.getPeerName(peerId)}`,
      );
      return true;
    } catch {
      this.callbacks.onToast("error", "Could not connect to send text.");
      return false;
    }
  }

  removePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (entry) {
      this.rejectOpenWaiters(entry, new Error("Peer disconnected"));
      try {
        entry.dc?.close();
        entry.pc.close();
      } catch {
        // Ignore cleanup errors
      }
      this.peers.delete(peerId);
    }

    const relay = this.relays.get(peerId);
    if (relay) {
      const waiters = relay.readyWaiters.splice(0, relay.readyWaiters.length);
      for (const waiter of waiters) {
        waiter.reject(new Error("Peer disconnected"));
      }
      for (const tracker of relay.ackWaiters.values()) {
        tracker.notify();
      }
      this.relays.delete(peerId);
    }

    for (const [id, job] of this.outgoingJobs.entries()) {
      if (job.peerId === peerId && !job.cancelled) {
        job.cancelled = true;
        this.callbacks.onTransferUpdate(id, {
          status: "failed",
          errorMessage: "Device went offline",
        });
      }
    }

    for (const [id, job] of this.activeIncomingJobs.entries()) {
      if (job.peerId === peerId && !job.cancelled) {
        job.cancelled = true;
        if (job.activeSink) {
          void job.activeSink.abort();
          job.activeSink = null;
        }
        this.activeIncomingJobs.delete(id);
        void transferWakeLock.release();
        this.callbacks.onTransferUpdate(id, {
          status: "failed",
          errorMessage: "Sender disconnected",
        });
      }
    }

    for (const [id, req] of this.pendingIncomingOffers.entries()) {
      if (req.peerId === peerId) {
        this.pendingIncomingOffers.delete(id);
        this.callbacks.onIncomingRequest(null);
      }
    }
  }

  destroyAll(): void {
    const peerIds = new Set([...this.peers.keys(), ...this.relays.keys()]);
    for (const peerId of peerIds) {
      this.removePeer(peerId);
    }
  }

  private getKnownPath(peerId: string): ConnectionPath {
    const entry = this.peers.get(peerId);
    if (entry?.dc?.readyState === "open" && entry.connectionPath !== "unknown") {
      return entry.connectionPath;
    }
    if (this.relays.get(peerId)?.aesKey) {
      return "relayed";
    }
    return entry?.connectionPath ?? "unknown";
  }

  private getOrCreateRelay(peerId: string): RelayPeerSession {
    let session = this.relays.get(peerId);
    if (!session) {
      session = {
        peerId,
        keyPairPromise: null,
        sentPub: false,
        aesKey: null,
        readyWaiters: [],
        relayChain: Promise.resolve(),
        ackWaiters: new Map(),
      };
      this.relays.set(peerId, session);
    }
    return session;
  }

  private async ensureE2eRelay(peerId: string): Promise<CryptoKey> {
    const relay = this.getOrCreateRelay(peerId);
    if (relay.aesKey) return relay.aesKey;

    if (!relay.keyPairPromise) {
      relay.keyPairPromise = generateEcdhKeyPair();
    }
    const { publicJwkJson } = await relay.keyPairPromise;

    if (!relay.sentPub) {
      relay.sentPub = true;
      this.callbacks.sendRelay(peerId, {
        kind: "ecdh-pub",
        jwk: publicJwkJson,
      });
    }

    if (relay.aesKey) return relay.aesKey;

    return new Promise<CryptoKey>((resolve, reject) => {
      const timeout = setTimeout(() => {
        relay.sentPub = false;
        reject(
          new Error(
            "Could not reach the other device. Make sure both tabs stay open.",
          ),
        );
      }, RELAY_HANDSHAKE_TIMEOUT_MS);

      relay.readyWaiters.push({
        resolve: (key) => {
          clearTimeout(timeout);
          resolve(key);
        },
        reject: (err) => {
          clearTimeout(timeout);
          reject(err);
        },
      });
    });
  }

  /**
   * Always tries direct WebRTC DataChannel first (full LAN speed, DTLS).
   * If direct ICE is blocked by router NAT / mDNS / cellular firewall, seamlessly
   * establishes an ephemeral ECDH + AES-256-GCM encrypted relay with zero server storage.
   */
  private async ensureTransport(peerId: string): Promise<ActiveTransport> {
    const existingEntry = this.peers.get(peerId);
    if (existingEntry?.dc && existingEntry.dc.readyState === "open") {
      return { mode: "webrtc", dc: existingEntry.dc };
    }

    const existingRelay = this.relays.get(peerId);
    if (existingRelay?.aesKey) {
      return { mode: "relay", aesKey: existingRelay.aesKey };
    }

    try {
      const dc = await this.ensureDataChannel(peerId);
      return { mode: "webrtc", dc };
    } catch {
      const aesKey = await this.ensureE2eRelay(peerId);
      return { mode: "relay", aesKey };
    }
  }

  private async sendControlViaTransport(
    peerId: string,
    transport: ActiveTransport,
    message: DataChannelControlMessage,
  ): Promise<void> {
    const json = JSON.stringify(message);
    if (transport.mode === "webrtc" && transport.dc?.readyState === "open") {
      transport.dc.send(json);
      return;
    }
    const aesKey = transport.aesKey ?? this.relays.get(peerId)?.aesKey;
    if (aesKey) {
      const { iv, data } = await encryptText(aesKey, json);
      this.callbacks.sendRelay(peerId, {
        kind: "enc-control",
        iv,
        data,
      });
    }
  }

  private async sendControlIfReady(
    peerId: string,
    message: DataChannelControlMessage,
  ): Promise<void> {
    const entry = this.peers.get(peerId);
    if (entry?.dc && entry.dc.readyState === "open") {
      entry.dc.send(JSON.stringify(message));
      return;
    }
    const aesKey = this.relays.get(peerId)?.aesKey;
    if (aesKey) {
      const { iv, data } = await encryptText(aesKey, JSON.stringify(message));
      this.callbacks.sendRelay(peerId, {
        kind: "enc-control",
        iv,
        data,
      });
    }
  }

  private getOrCreateEntry(
    peerId: string,
    createChannel: boolean,
  ): PeerConnectionEntry {
    const existing = this.peers.get(peerId);
    if (
      existing &&
      existing.pc.connectionState !== "closed" &&
      existing.pc.connectionState !== "failed"
    ) {
      if (createChannel && !existing.dc) {
        const dc = existing.pc.createDataChannel("byzo-share", {
          ordered: true,
        });
        this.attachDataChannel(existing, dc);
      }
      return existing;
    }

    if (existing) {
      this.resetPeerConnection(peerId, new Error("Reconnecting"));
    }

    const pc = new RTCPeerConnection(getRtcConfiguration());
    const entry: PeerConnectionEntry = {
      peerId,
      pc,
      dc: null,
      makingOffer: false,
      ignoreOffer: false,
      pendingCandidates: [],
      signalChain: Promise.resolve(),
      openWaiters: [],
      connectionPath: "unknown",
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.callbacks.sendSignal(peerId, {
          kind: "ice-candidate",
          candidate: {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid ?? null,
            sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
            ...(event.candidate.usernameFragment != null
              ? { usernameFragment: event.candidate.usernameFragment }
              : {}),
          },
        });
      }
    };

    pc.onnegotiationneeded = async () => {
      try {
        entry.makingOffer = true;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (pc.localDescription?.sdp) {
          this.callbacks.sendSignal(peerId, {
            kind: "offer",
            sdp: pc.localDescription.sdp,
          });
        }
      } catch {
        // Ignore transient negotiation race
      } finally {
        entry.makingOffer = false;
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        void this.refreshConnectionPath(entry);
      } else if (
        pc.connectionState === "failed" ||
        pc.connectionState === "closed"
      ) {
        this.rejectOpenWaiters(entry, new Error("Direct WebRTC failed"));
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (
        pc.iceConnectionState === "connected" ||
        pc.iceConnectionState === "completed"
      ) {
        void this.refreshConnectionPath(entry);
      } else if (pc.iceConnectionState === "failed") {
        this.resetPeerConnection(peerId, new Error("Direct ICE failed"));
      }
    };

    pc.ondatachannel = (event) => {
      this.attachDataChannel(entry, event.channel);
    };

    this.peers.set(peerId, entry);

    if (createChannel) {
      const dc = pc.createDataChannel("byzo-share", { ordered: true });
      this.attachDataChannel(entry, dc);
    }

    return entry;
  }

  private attachDataChannel(
    entry: PeerConnectionEntry,
    dc: RTCDataChannel,
  ): void {
    entry.dc = dc;
    dc.binaryType = "arraybuffer";
    dc.bufferedAmountLowThreshold = BUFFER_LOW_THRESHOLD;

    const handleOpen = () => {
      void this.refreshConnectionPath(entry);
      const waiters = entry.openWaiters.splice(0, entry.openWaiters.length);
      for (const waiter of waiters) {
        waiter.resolve(dc);
      }
    };

    dc.onopen = handleOpen;
    if (dc.readyState === "open") {
      handleOpen();
    }

    dc.onclose = () => {
      if (entry.dc === dc) {
        entry.dc = null;
      }
      this.rejectOpenWaiters(entry, new Error("Data channel closed"));
    };

    dc.onmessage = (event: MessageEvent) => {
      if (typeof event.data === "string") {
        this.handleControlMessage(entry.peerId, event.data);
      } else if (event.data instanceof ArrayBuffer) {
        this.handleBinaryChunk(entry.peerId, event.data);
      } else if (event.data instanceof Blob) {
        void event.data.arrayBuffer().then((buf) => {
          this.handleBinaryChunk(entry.peerId, buf);
        });
      }
    };
  }

  private async ensureDataChannel(peerId: string): Promise<RTCDataChannel> {
    const entry = this.getOrCreateEntry(peerId, true);
    if (entry.dc && entry.dc.readyState === "open") {
      return entry.dc;
    }

    return new Promise<RTCDataChannel>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.resetPeerConnection(peerId, new Error("Direct WebRTC timed out"));
      }, WEBRTC_DIRECT_TIMEOUT_MS);

      entry.openWaiters.push({
        resolve: (dc) => {
          clearTimeout(timeout);
          resolve(dc);
        },
        reject: (err) => {
          clearTimeout(timeout);
          reject(err);
        },
      });
    });
  }

  private resetPeerConnection(peerId: string, err: Error): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    this.peers.delete(peerId);
    this.rejectOpenWaiters(entry, err);
    try {
      entry.dc?.close();
      entry.pc.close();
    } catch {
      // Ignore cleanup errors
    }
  }

  private rejectOpenWaiters(entry: PeerConnectionEntry, err: Error): void {
    const waiters = entry.openWaiters.splice(0, entry.openWaiters.length);
    for (const waiter of waiters) {
      waiter.reject(err);
    }
  }

  private async flushPendingCandidates(
    entry: PeerConnectionEntry,
  ): Promise<void> {
    const queue = entry.pendingCandidates.splice(
      0,
      entry.pendingCandidates.length,
    );
    for (const candidate of queue) {
      try {
        await entry.pc.addIceCandidate(candidate);
      } catch {
        // Ignore stale candidate
      }
    }
  }

  private async refreshConnectionPath(
    entry: PeerConnectionEntry,
  ): Promise<void> {
    const path = await inspectConnectionPath(entry.pc);
    if (path !== "unknown" && path !== entry.connectionPath) {
      entry.connectionPath = path;
      this.callbacks.onConnectionPathChange(entry.peerId, path);
    }
  }

  private handleControlMessage(peerId: string, raw: string): void {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return;
    }

    const parsed = DataChannelControlSchema.safeParse(json);
    if (!parsed.success) return;
    const msg = parsed.data;

    switch (msg.type) {
      case "transfer-offer": {
        const request: IncomingTransferRequest = {
          transferId: msg.transferId,
          peerId,
          peerName: this.callbacks.getPeerName(peerId),
          peerColor: this.callbacks.getPeerColor(peerId),
          files: msg.files,
          totalBytes: msg.totalBytes,
        };
        this.pendingIncomingOffers.set(msg.transferId, request);
        this.callbacks.onIncomingRequest(request);
        break;
      }

      case "transfer-accept": {
        const job = this.outgoingJobs.get(msg.transferId);
        if (job && !job.started && !job.cancelled) {
          job.started = true;
          void this.streamOutgoingJob(job);
        }
        break;
      }

      case "transfer-decline": {
        const job = this.outgoingJobs.get(msg.transferId);
        if (job) {
          job.cancelled = true;
          this.callbacks.onTransferUpdate(msg.transferId, {
            status: "declined",
            errorMessage: "Declined by recipient",
          });
          this.callbacks.onToast(
            "info",
            `${this.callbacks.getPeerName(peerId)} declined the transfer.`,
          );
        }
        break;
      }

      case "transfer-cancel": {
        const outJob = this.outgoingJobs.get(msg.transferId);
        if (outJob) {
          outJob.cancelled = true;
          this.callbacks.onTransferUpdate(msg.transferId, {
            status: "cancelled",
            errorMessage: "Cancelled by recipient",
          });
        }
        const inJob = this.activeIncomingJobs.get(msg.transferId);
        if (inJob) {
          inJob.cancelled = true;
          if (inJob.activeSink) {
            void inJob.activeSink.abort();
            inJob.activeSink = null;
          }
          this.activeIncomingJobs.delete(msg.transferId);
          void transferWakeLock.release();
          this.callbacks.onTransferUpdate(msg.transferId, {
            status: "cancelled",
            errorMessage: "Cancelled by sender",
          });
        }
        if (this.pendingIncomingOffers.has(msg.transferId)) {
          this.pendingIncomingOffers.delete(msg.transferId);
          this.callbacks.onIncomingRequest(null);
        }
        break;
      }

      case "file-start": {
        const inJob = this.activeIncomingJobs.get(msg.transferId);
        if (!inJob || inJob.cancelled) return;
        inJob.activeFileIndex = msg.fileIndex;
        inJob.writeChain = inJob.writeChain.then(async () => {
          if (inJob.cancelled) return;
          inJob.activeSink = await createDiskSink({
            filename: msg.name,
            size: msg.size,
            mimeType: msg.mimeType,
            targets: inJob.targets,
            fileIndex: msg.fileIndex,
          });
        });
        this.callbacks.onTransferUpdate(msg.transferId, {
          currentFileIndex: msg.fileIndex,
        });
        break;
      }

      case "file-end": {
        const inJob = this.activeIncomingJobs.get(msg.transferId);
        if (!inJob || inJob.cancelled) return;
        inJob.writeChain = inJob.writeChain.then(async () => {
          if (inJob.activeSink) {
            await inJob.activeSink.close();
            inJob.activeSink = null;
          }
        });
        break;
      }

      case "transfer-complete": {
        const inJob = this.activeIncomingJobs.get(msg.transferId);
        if (!inJob || inJob.cancelled) return;
        void inJob.writeChain.then(async () => {
          if (inJob.activeSink) {
            await inJob.activeSink.close();
            inJob.activeSink = null;
          }
          this.activeIncomingJobs.delete(msg.transferId);
          await transferWakeLock.release();
          this.callbacks.onTransferUpdate(msg.transferId, {
            transferredBytes: inJob.totalBytes,
            speedBps: 0,
            etaSeconds: 0,
            status: "completed",
            completedAt: Date.now(),
          });
          this.callbacks.onToast(
            "success",
            `Received ${inJob.files.length} ${inJob.files.length === 1 ? "file" : "files"} from ${this.callbacks.getPeerName(peerId)}`,
          );
        });
        break;
      }

      case "text-message": {
        this.callbacks.onTextReceived(peerId, msg.id, msg.text);
        break;
      }
    }
  }

  private handleBinaryChunk(peerId: string, chunk: ArrayBuffer): void {
    let targetJob: IncomingTransferJob | undefined;
    for (const job of this.activeIncomingJobs.values()) {
      if (job.peerId === peerId && !job.cancelled) {
        targetJob = job;
        break;
      }
    }
    if (!targetJob) return;
    const job = targetJob;

    const bytes = chunk.byteLength;
    job.transferredBytes += bytes;

    job.writeChain = job.writeChain.then(async () => {
      if (job.cancelled || !job.activeSink) return;
      try {
        await job.activeSink.write(chunk);
      } catch {
        job.cancelled = true;
        this.activeIncomingJobs.delete(job.transferId);
        void transferWakeLock.release();
        this.callbacks.onTransferUpdate(job.transferId, {
          status: "failed",
          errorMessage: "Disk write error",
        });
      }
    });

    const now = Date.now();
    const dt = (now - job.lastTickAt) / 1000;
    if (dt >= 0.12 || job.transferredBytes >= job.totalBytes) {
      const instSpeed = dt > 0 ? (job.transferredBytes - job.lastTickBytes) / dt : 0;
      job.ewmaSpeedBps =
        job.ewmaSpeedBps === 0
          ? instSpeed
          : job.ewmaSpeedBps * 0.72 + instSpeed * 0.28;
      job.lastTickAt = now;
      job.lastTickBytes = job.transferredBytes;

      const remaining = Math.max(0, job.totalBytes - job.transferredBytes);
      const eta = job.ewmaSpeedBps > 0 ? remaining / job.ewmaSpeedBps : 0;

      this.callbacks.onTransferUpdate(job.transferId, {
        transferredBytes: job.transferredBytes,
        speedBps: job.ewmaSpeedBps,
        etaSeconds: eta,
        connectionPath: this.getKnownPath(peerId),
      });
    }
  }

  private async streamOutgoingJob(job: OutgoingTransferJob): Promise<void> {
    let transport: ActiveTransport;
    try {
      transport = await this.ensureTransport(job.peerId);
    } catch {
      this.callbacks.onTransferUpdate(job.transferId, {
        status: "failed",
        errorMessage: "Peer connection is not open",
      });
      return;
    }

    await transferWakeLock.acquire();
    const startedAt = Date.now();
    let lastTickAt = startedAt;
    let lastTickBytes = 0;
    let transferredBytes = 0;
    let ewmaSpeedBps = 0;
    let chunkSeq = 0;

    const relaySession =
      transport.mode === "relay" ? this.relays.get(job.peerId) : undefined;
    let ackResolve: (() => void) | null = null;
    const ackState = {
      ackedSeq: -1,
      notify: () => {
        if (ackResolve) {
          const fn = ackResolve;
          ackResolve = null;
          fn();
        }
      },
    };
    if (relaySession) {
      relaySession.ackWaiters.set(job.transferId, ackState);
    }

    this.callbacks.onTransferUpdate(job.transferId, {
      status: "transferring",
      startedAt,
      connectionPath:
        transport.mode === "relay" ? "relayed" : this.getKnownPath(job.peerId),
    });

    try {
      for (let i = 0; i < job.files.length; i += 1) {
        if (job.cancelled) break;
        const file = job.files[i];
        const meta = job.fileItems[i];
        if (!file || !meta) continue;

        this.callbacks.onTransferUpdate(job.transferId, {
          currentFileIndex: i,
        });

        await this.sendControlViaTransport(job.peerId, transport, {
          type: "file-start",
          transferId: job.transferId,
          fileIndex: i,
          fileId: meta.id,
          name: meta.name,
          size: meta.size,
          mimeType: meta.mimeType,
        });

        let offset = 0;
        while (offset < file.size) {
          if (job.cancelled) break;

          const slice = file.slice(offset, offset + CHUNK_SIZE);
          const buffer = await slice.arrayBuffer();
          if (job.cancelled) break;

          if (transport.mode === "webrtc" && transport.dc) {
            if (transport.dc.readyState !== "open") {
              throw new Error("Connection closed during transfer");
            }
            if (transport.dc.bufferedAmount >= BUFFER_HIGH_WATER) {
              await this.waitForBufferLow(transport.dc);
            }
            transport.dc.send(buffer);
          } else if (transport.mode === "relay" && transport.aesKey) {
            while (
              !job.cancelled &&
              chunkSeq - ackState.ackedSeq > RELAY_WINDOW_SIZE
            ) {
              await new Promise<void>((resolve) => {
                ackResolve = resolve;
                setTimeout(resolve, 250);
              });
            }
            if (job.cancelled) break;
            const { iv, data } = await encryptBuffer(transport.aesKey, buffer);
            this.callbacks.sendRelay(job.peerId, {
              kind: "enc-chunk",
              transferId: job.transferId,
              seq: chunkSeq,
              iv,
              data,
            });
            chunkSeq += 1;
          } else {
            throw new Error("Transport unavailable");
          }

          offset += buffer.byteLength;
          transferredBytes += buffer.byteLength;

          const now = Date.now();
          const dt = (now - lastTickAt) / 1000;
          if (dt >= 0.12 || transferredBytes >= job.totalBytes) {
            const instSpeed =
              dt > 0 ? (transferredBytes - lastTickBytes) / dt : 0;
            ewmaSpeedBps =
              ewmaSpeedBps === 0
                ? instSpeed
                : ewmaSpeedBps * 0.72 + instSpeed * 0.28;
            lastTickAt = now;
            lastTickBytes = transferredBytes;

            const remaining = Math.max(0, job.totalBytes - transferredBytes);
            const eta = ewmaSpeedBps > 0 ? remaining / ewmaSpeedBps : 0;

            this.callbacks.onTransferUpdate(job.transferId, {
              transferredBytes,
              speedBps: ewmaSpeedBps,
              etaSeconds: eta,
              connectionPath:
                transport.mode === "relay"
                  ? "relayed"
                  : this.getKnownPath(job.peerId),
            });
          }
        }

        if (job.cancelled) break;

        if (
          transport.mode === "webrtc" &&
          transport.dc &&
          transport.dc.bufferedAmount > BUFFER_LOW_THRESHOLD
        ) {
          await this.waitForBufferLow(transport.dc);
        }

        await this.sendControlViaTransport(job.peerId, transport, {
          type: "file-end",
          transferId: job.transferId,
          fileIndex: i,
          fileId: meta.id,
        });
      }

      if (!job.cancelled) {
        await this.sendControlViaTransport(job.peerId, transport, {
          type: "transfer-complete",
          transferId: job.transferId,
        });

        this.callbacks.onTransferUpdate(job.transferId, {
          transferredBytes: job.totalBytes,
          speedBps: 0,
          etaSeconds: 0,
          status: "completed",
          completedAt: Date.now(),
        });
        this.callbacks.onToast(
          "success",
          `Sent ${job.files.length} ${job.files.length === 1 ? "file" : "files"} to ${this.callbacks.getPeerName(job.peerId)}`,
        );
      }
    } catch (err) {
      if (!job.cancelled) {
        const message =
          err instanceof Error ? err.message : "Transfer interrupted";
        this.callbacks.onTransferUpdate(job.transferId, {
          status: "failed",
          errorMessage: message,
        });
        this.callbacks.onToast("error", message);
      }
    } finally {
      if (relaySession) {
        relaySession.ackWaiters.delete(job.transferId);
      }
      await transferWakeLock.release();
    }
  }

  private waitForBufferLow(dc: RTCDataChannel): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (dc.readyState !== "open") {
        reject(new Error("Data channel closed"));
        return;
      }
      if (dc.bufferedAmount <= BUFFER_LOW_THRESHOLD) {
        resolve();
        return;
      }

      const cleanup = () => {
        dc.removeEventListener("bufferedamountlow", onLow);
        dc.removeEventListener("close", onClose);
      };
      const onLow = () => {
        cleanup();
        resolve();
      };
      const onClose = () => {
        cleanup();
        reject(new Error("Data channel closed"));
      };

      dc.addEventListener("bufferedamountlow", onLow);
      dc.addEventListener("close", onClose);
    });
  }
}
