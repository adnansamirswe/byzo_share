import { create } from "zustand";
import type { DeviceIdentity } from "@/lib/device-identity";
import type {
  PeerInfo,
  SignalingConnectionState,
} from "@/lib/signaling-client/types";

export type ConnectionPath = "unknown" | "direct" | "relayed";

export interface TransferFileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  thumbnailUrl?: string;
}

export type TransferStatus =
  | "pending-acceptance"
  | "transferring"
  | "completed"
  | "declined"
  | "failed"
  | "cancelled";

export interface TransferSession {
  id: string;
  peerId: string;
  peerName: string;
  direction: "outgoing" | "incoming";
  files: TransferFileItem[];
  totalBytes: number;
  transferredBytes: number;
  currentFileIndex: number;
  speedBps: number;
  etaSeconds: number;
  status: TransferStatus;
  errorMessage?: string;
  startedAt: number;
  completedAt?: number;
  connectionPath: ConnectionPath;
}

export interface IncomingTransferRequest {
  transferId: string;
  peerId: string;
  peerName: string;
  peerColor: string;
  files: TransferFileItem[];
  totalBytes: number;
}

export interface ReceivedTextItem {
  id: string;
  peerId: string;
  peerName: string;
  text: string;
  receivedAt: number;
}

interface ShareState {
  self: DeviceIdentity | null;
  peerId: string | null;
  connectionState: SignalingConnectionState;
  peers: PeerInfo[];
  peerPaths: Record<string, ConnectionPath>;
  activeRoomCode: string | null;
  transfers: TransferSession[];
  incomingRequest: IncomingTransferRequest | null;
  receivedTexts: ReceivedTextItem[];
  roomModalOpen: boolean;
  textTargetPeerId: string | null;
  draggingOverWindow: boolean;
  dragOverPeerId: string | null;

  setSelf: (identity: DeviceIdentity) => void;
  setPeerId: (id: string | null) => void;
  setConnectionState: (state: SignalingConnectionState) => void;
  setPeers: (peers: PeerInfo[]) => void;
  upsertPeer: (peer: PeerInfo) => void;
  removePeer: (peerId: string) => void;
  setPeerPath: (peerId: string, path: ConnectionPath) => void;
  setActiveRoomCode: (code: string | null) => void;

  upsertTransfer: (transfer: TransferSession) => void;
  updateTransfer: (
    id: string,
    patch: Partial<TransferSession>,
  ) => void;
  dismissTransfer: (id: string) => void;

  setIncomingRequest: (req: IncomingTransferRequest | null) => void;
  addReceivedText: (item: ReceivedTextItem) => void;
  dismissReceivedText: (id: string) => void;

  setRoomModalOpen: (open: boolean) => void;
  setTextTargetPeerId: (peerId: string | null) => void;
  setDraggingOverWindow: (dragging: boolean) => void;
  setDragOverPeerId: (peerId: string | null) => void;
}

export const useShareStore = create<ShareState>((set) => ({
  self: null,
  peerId: null,
  connectionState: "connecting",
  peers: [],
  peerPaths: {},
  activeRoomCode: null,
  transfers: [],
  incomingRequest: null,
  receivedTexts: [],
  roomModalOpen: false,
  textTargetPeerId: null,
  draggingOverWindow: false,
  dragOverPeerId: null,

  setSelf: (self) => set({ self }),
  setPeerId: (peerId) => set({ peerId }),
  setConnectionState: (connectionState) => set({ connectionState }),
  setPeers: (peers) => set({ peers }),
  upsertPeer: (peer) =>
    set((state) => {
      const idx = state.peers.findIndex((p) => p.id === peer.id);
      if (idx === -1) {
        return { peers: [...state.peers, peer] };
      }
      const next = [...state.peers];
      next[idx] = peer;
      return { peers: next };
    }),
  removePeer: (peerId) =>
    set((state) => {
      const nextPaths = { ...state.peerPaths };
      delete nextPaths[peerId];
      return {
        peers: state.peers.filter((p) => p.id !== peerId),
        peerPaths: nextPaths,
      };
    }),
  setPeerPath: (peerId, path) =>
    set((state) => ({
      peerPaths: { ...state.peerPaths, [peerId]: path },
    })),
  setActiveRoomCode: (activeRoomCode) => set({ activeRoomCode }),

  upsertTransfer: (transfer) =>
    set((state) => {
      const idx = state.transfers.findIndex((t) => t.id === transfer.id);
      if (idx === -1) {
        return { transfers: [transfer, ...state.transfers].slice(0, 12) };
      }
      const next = [...state.transfers];
      next[idx] = transfer;
      return { transfers: next };
    }),
  updateTransfer: (id, patch) =>
    set((state) => ({
      transfers: state.transfers.map((t) =>
        t.id === id ? { ...t, ...patch } : t,
      ),
    })),
  dismissTransfer: (id) =>
    set((state) => ({
      transfers: state.transfers.filter((t) => t.id !== id),
    })),

  setIncomingRequest: (incomingRequest) => set({ incomingRequest }),
  addReceivedText: (item) =>
    set((state) => ({
      receivedTexts: [item, ...state.receivedTexts].slice(0, 8),
    })),
  dismissReceivedText: (id) =>
    set((state) => ({
      receivedTexts: state.receivedTexts.filter((item) => item.id !== id),
    })),

  setRoomModalOpen: (roomModalOpen) => set({ roomModalOpen }),
  setTextTargetPeerId: (textTargetPeerId) => set({ textTargetPeerId }),
  setDraggingOverWindow: (draggingOverWindow) => set({ draggingOverWindow }),
  setDragOverPeerId: (dragOverPeerId) => set({ dragOverPeerId }),
}));
