import type { SignalPayload } from "@/lib/signaling-client/types";
import type {
  ConnectionPath,
  IncomingTransferRequest,
  TransferFileItem,
  TransferSession,
} from "@/store/use-share-store";
import {
  getRtcConfiguration,
  hasTurnConfigured,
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

export interface WebRtcManagerCallbacks {
  getSelfPeerId: () => string | null;
  getPeerName: (peerId: string) => string;
  getPeerColor: (peerId: string) => string;
  resolveLivePeerId: (peerId: string, fallbackPeerName: string) => string | null;
  sendSignal: (toPeerId: string, payload: SignalPayload) => void;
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
      // Recoverable negotiation error; next action will renegotiate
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

    const existingPath = this.peers.get(peerId)?.connectionPath ?? "unknown";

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
      const dc = await this.ensureDataChannel(peerId);
      const path = this.peers.get(peerId)?.connectionPath ?? "unknown";
      this.callbacks.onTransferUpdate(transferId, { connectionPath: path });

      this.sendControl(dc, {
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

    const path = this.peers.get(req.peerId)?.connectionPath ?? "unknown";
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
      connectionPath: path,
    });

    await transferWakeLock.acquire();

    try {
      const dc = await this.ensureDataChannel(req.peerId);
      this.sendControl(dc, { type: "transfer-accept", transferId });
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

    const entry = this.peers.get(req.peerId);
    if (entry?.dc && entry.dc.readyState === "open") {
      this.sendControl(entry.dc, { type: "transfer-decline", transferId });
    }
  }

  cancelTransfer(transferId: string): void {
    const outJob = this.outgoingJobs.get(transferId);
    if (outJob) {
      outJob.cancelled = true;
      const entry = this.peers.get(outJob.peerId);
      if (entry?.dc && entry.dc.readyState === "open") {
        this.sendControl(entry.dc, { type: "transfer-cancel", transferId });
      }
      this.callbacks.onTransferUpdate(transferId, {
        status: "cancelled",
        errorMessage: "Cancelled",
      });
      return;
    }

    const inJob = this.activeIncomingJobs.get(transferId);
    if (inJob) {
      inJob.cancelled = true;
      const entry = this.peers.get(inJob.peerId);
      if (entry?.dc && entry.dc.readyState === "open") {
        this.sendControl(entry.dc, { type: "transfer-cancel", transferId });
      }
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
      const dc = await this.ensureDataChannel(peerId);
      this.sendControl(dc, {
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
    if (!entry) return;
    this.rejectOpenWaiters(entry, new Error("Peer disconnected"));
    try {
      entry.dc?.close();
      entry.pc.close();
    } catch {
      // Ignore cleanup errors
    }
    this.peers.delete(peerId);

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
    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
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
      this.removePeer(peerId);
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
        this.rejectOpenWaiters(entry, new Error("Peer connection failed"));
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (
        pc.iceConnectionState === "connected" ||
        pc.iceConnectionState === "completed"
      ) {
        void this.refreshConnectionPath(entry);
      } else if (pc.iceConnectionState === "failed") {
        const msg = hasTurnConfigured()
          ? "WebRTC connection failed. Please retry."
          : "Direct P2P blocked by network/NAT. Connect both devices to the same Wi-Fi, or configure a TURN server.";
        this.resetPeerConnection(peerId, new Error(msg));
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
        const msg = hasTurnConfigured()
          ? "Timed out connecting to device. Make sure both tabs stay open and retry."
          : "Direct P2P timed out (cellular or strict firewall NAT). Put both devices on the same Wi-Fi, or configure TURN credentials.";
        this.resetPeerConnection(peerId, new Error(msg));
      }, 18_000);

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

  private sendControl(
    dc: RTCDataChannel,
    message: DataChannelControlMessage,
  ): void {
    if (dc.readyState === "open") {
      dc.send(JSON.stringify(message));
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
        connectionPath: this.peers.get(peerId)?.connectionPath ?? "unknown",
      });
    }
  }

  private async streamOutgoingJob(job: OutgoingTransferJob): Promise<void> {
    const entry = this.peers.get(job.peerId);
    const dc = entry?.dc;
    if (!dc || dc.readyState !== "open") {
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

    this.callbacks.onTransferUpdate(job.transferId, {
      status: "transferring",
      startedAt,
      connectionPath: entry.connectionPath,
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

        this.sendControl(dc, {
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
          if (dc.readyState !== "open") {
            throw new Error("Connection closed during transfer");
          }

          if (dc.bufferedAmount >= BUFFER_HIGH_WATER) {
            await this.waitForBufferLow(dc);
          }

          const slice = file.slice(offset, offset + CHUNK_SIZE);
          const buffer = await slice.arrayBuffer();
          if (job.cancelled) break;

          dc.send(buffer);
          offset += buffer.byteLength;
          transferredBytes += buffer.byteLength;

          const now = Date.now();
          const dt = (now - lastTickAt) / 1000;
          if (dt >= 0.12 || transferredBytes >= job.totalBytes) {
            const instSpeed = dt > 0 ? (transferredBytes - lastTickBytes) / dt : 0;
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
              connectionPath: entry.connectionPath,
            });
          }
        }

        if (job.cancelled) break;

        // Wait for channel buffer to drain before closing file boundary
        if (dc.bufferedAmount > BUFFER_LOW_THRESHOLD) {
          await this.waitForBufferLow(dc);
        }

        this.sendControl(dc, {
          type: "file-end",
          transferId: job.transferId,
          fileIndex: i,
          fileId: meta.id,
        });
      }

      if (!job.cancelled) {
        this.sendControl(dc, {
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
