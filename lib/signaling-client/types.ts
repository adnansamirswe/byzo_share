import type { DeviceType } from "@/lib/device-identity";

export interface PeerInfo {
  id: string;
  displayName: string;
  avatarColor: string;
  deviceType: DeviceType;
  osName: string;
  browserName: string;
  via: "nearby" | "room";
}

export type SignalPayload =
  | { kind: "offer"; sdp: string }
  | { kind: "answer"; sdp: string }
  | { kind: "ice-candidate"; candidate: RTCIceCandidateInit };

export type SignalingConnectionState =
  | "connecting"
  | "online"
  | "reconnecting"
  | "offline";

export type IncomingServerMessage =
  | {
      type: "welcome";
      peerId: string;
      roomCode: string | null;
      peers: PeerInfo[];
    }
  | {
      type: "peers-sync";
      roomCode: string | null;
      peers: PeerInfo[];
    }
  | {
      type: "peer-joined";
      peer: PeerInfo;
    }
  | {
      type: "peer-updated";
      peer: PeerInfo;
    }
  | {
      type: "peer-left";
      peerId: string;
    }
  | {
      type: "room-joined";
      roomCode: string;
      peers: PeerInfo[];
    }
  | {
      type: "room-left";
      peers: PeerInfo[];
    }
  | {
      type: "signal";
      from: string;
      payload: SignalPayload;
    }
  | {
      type: "pong";
    }
  | {
      type: "error";
      code: string;
      message: string;
    };
