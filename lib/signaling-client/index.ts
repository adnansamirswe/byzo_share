import type { DeviceIdentity } from "@/lib/device-identity";
import type {
  IncomingServerMessage,
  PeerInfo,
  RelayPayload,
  SignalPayload,
  SignalingConnectionState,
} from "./types";

export interface SignalingClientHandlers {
  onConnectionState: (state: SignalingConnectionState) => void;
  onWelcome: (peerId: string, roomCode: string | null, peers: PeerInfo[]) => void;
  onPeerJoined: (peer: PeerInfo) => void;
  onPeerUpdated: (peer: PeerInfo) => void;
  onPeerLeft: (peerId: string) => void;
  onRoomJoined: (roomCode: string, peers: PeerInfo[]) => void;
  onRoomLeft: (peers: PeerInfo[]) => void;
  onPeersSync: (roomCode: string | null, peers: PeerInfo[]) => void;
  onSignal: (fromPeerId: string, payload: SignalPayload) => void;
  onRelay: (fromPeerId: string, payload: RelayPayload) => void;
  onError: (code: string, message: string) => void;
}

export function resolveSignalingUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SIGNALING_URL?.trim();
  if (configured) return configured;

  if (typeof window === "undefined") {
    return "ws://localhost:8080/ws";
  }

  const isHttps = window.location.protocol === "https:";
  const protocol = isHttps ? "wss:" : "ws:";

  // In local `next dev`, connect to the standalone signaling server on :8080.
  // In production builds (Docker / Dokploy), default to same-origin `/ws`.
  if (process.env.NODE_ENV === "development") {
    return `${protocol}//${window.location.hostname}:8080/ws`;
  }

  return `${protocol}//${window.location.host}/ws`;
}

const CLIENT_ID_STORAGE_KEY = "byzo-share-tab-client-id";

function getOrCreateTabClientId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,48}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    const created = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return undefined;
  }
}

export class SignalingClient {
  private ws: WebSocket | null = null;
  private handlers: SignalingClientHandlers;
  private identity: DeviceIdentity;
  private desiredRoomCode: string | null;
  private publicIpv4: string | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private intentionallyClosed = false;
  private visibilityListener: (() => void) | null = null;

  constructor(
    identity: DeviceIdentity,
    handlers: SignalingClientHandlers,
    initialRoomCode: string | null = null,
  ) {
    this.identity = identity;
    this.handlers = handlers;
    this.desiredRoomCode = initialRoomCode;
  }

  connect(): void {
    if (typeof window === "undefined") return;
    this.intentionallyClosed = false;
    this.setupVisibilityRecovery();
    this.openSocket(false);
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    this.clearTimers();
    if (this.visibilityListener && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityListener);
      this.visibilityListener = null;
    }
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    this.handlers.onConnectionState("offline");
  }

  updateIdentity(identity: DeviceIdentity): void {
    this.identity = identity;
    this.send({
      type: "update-profile",
      displayName: identity.displayName,
      avatarColor: identity.avatarColor,
    });
  }

  updateNetworkIpv4(publicIpv4: string): void {
    if (!publicIpv4 || this.publicIpv4 === publicIpv4) return;
    this.publicIpv4 = publicIpv4;
    this.send({
      type: "update-network",
      publicIpv4,
    });
  }

  createRoom(): void {
    this.send({ type: "create-room" });
  }

  joinRoom(roomCode: string): void {
    const clean = roomCode.replace(/\D/g, "").slice(0, 6);
    if (clean.length !== 6) return;
    this.desiredRoomCode = clean;
    this.send({ type: "join-room", roomCode: clean });
  }

  leaveRoom(): void {
    this.desiredRoomCode = null;
    this.send({ type: "leave-room" });
  }

  sendSignal(to: string, payload: SignalPayload): void {
    this.send({ type: "signal", to, payload });
  }

  sendRelay(to: string, payload: RelayPayload): void {
    this.send({ type: "relay", to, payload });
  }

  private setupVisibilityRecovery(): void {
    if (this.visibilityListener || typeof document === "undefined") return;
    this.visibilityListener = () => {
      if (document.visibilityState === "visible" && !this.intentionallyClosed) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          this.reconnectAttempts = 0;
          this.openSocket(true);
        }
      }
    };
    document.addEventListener("visibilitychange", this.visibilityListener);
  }

  private openSocket(isReconnect: boolean): void {
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }

    this.handlers.onConnectionState(isReconnect ? "reconnecting" : "connecting");

    const url = resolveSignalingUrl();
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      const clientId = getOrCreateTabClientId();
      this.send({
        type: "hello",
        ...(clientId ? { clientId } : {}),
        displayName: this.identity.displayName,
        avatarColor: this.identity.avatarColor,
        deviceType: this.identity.deviceType,
        osName: this.identity.osName,
        browserName: this.identity.browserName,
        ...(this.desiredRoomCode ? { roomCode: this.desiredRoomCode } : {}),
        ...(this.publicIpv4 ? { publicIpv4: this.publicIpv4 } : {}),
      });

      this.pingTimer = setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.send({ type: "ping" });
        }
      }, 20_000);
    };

    ws.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== "string") return;
      let parsed: IncomingServerMessage;
      try {
        parsed = JSON.parse(event.data) as IncomingServerMessage;
      } catch {
        return;
      }

      switch (parsed.type) {
        case "welcome":
          this.desiredRoomCode = parsed.roomCode;
          this.handlers.onConnectionState("online");
          this.handlers.onWelcome(parsed.peerId, parsed.roomCode, parsed.peers);
          break;
        case "peers-sync":
          this.desiredRoomCode = parsed.roomCode;
          this.handlers.onPeersSync(parsed.roomCode, parsed.peers);
          break;
        case "peer-joined":
          this.handlers.onPeerJoined(parsed.peer);
          break;
        case "peer-updated":
          this.handlers.onPeerUpdated(parsed.peer);
          break;
        case "peer-left":
          this.handlers.onPeerLeft(parsed.peerId);
          break;
        case "room-joined":
          this.desiredRoomCode = parsed.roomCode;
          this.handlers.onRoomJoined(parsed.roomCode, parsed.peers);
          break;
        case "room-left":
          this.desiredRoomCode = null;
          this.handlers.onRoomLeft(parsed.peers);
          break;
        case "signal":
          this.handlers.onSignal(parsed.from, parsed.payload);
          break;
        case "relay":
          this.handlers.onRelay(parsed.from, parsed.payload);
          break;
        case "error":
          this.handlers.onError(parsed.code, parsed.message);
          break;
        case "pong":
          break;
      }
    };

    ws.onclose = () => {
      this.clearTimers();
      if (!this.intentionallyClosed) {
        this.scheduleReconnect();
      }
    };

    ws.onerror = () => {
      // onclose fires right after onerror and schedules reconnect
    };
  }

  private scheduleReconnect(): void {
    if (this.intentionallyClosed) return;
    this.handlers.onConnectionState("reconnecting");
    this.reconnectAttempts += 1;
    const baseDelay = Math.min(1000 * Math.pow(1.8, this.reconnectAttempts - 1), 10_000);
    const jitter = Math.floor(Math.random() * 450);
    this.reconnectTimer = setTimeout(() => {
      this.openSocket(true);
    }, baseDelay + jitter);
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
