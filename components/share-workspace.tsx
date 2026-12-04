"use client";

import * as React from "react";
import { QrCode, LogOut, Send, ShieldCheck, Lock } from "lucide-react";
import { toast } from "sonner";
import { loadOrCreateIdentity } from "@/lib/device-identity";
import { SignalingClient } from "@/lib/signaling-client";
import type {
  PeerInfo,
  RelayPayload,
  SignalPayload,
} from "@/lib/signaling-client/types";
import type { WebRtcManager } from "@/lib/webrtc/manager";
import { prepareSaveTargetsOnUserGesture } from "@/lib/webrtc/disk-writer";
import { useShareStore } from "@/store/use-share-store";
import { RadarStage } from "@/components/radar/radar-stage";
import { DragOverlay } from "@/components/radar/drag-overlay";
import { TransferDock } from "@/components/transfers/transfer-dock";
import { IncomingRequestSheet } from "@/components/transfers/incoming-request-sheet";
import {
  TextShareDialog,
  ReceivedTextTray,
} from "@/components/transfers/text-share-dialog";
import { RoomConnectDialog } from "@/components/room/room-connect-dialog";
import { Button } from "@/components/ui/button";
import { triggerHaptic } from "@/lib/utils";

function readInitialRoomFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("room")?.replace(/\D/g, "") ?? "";
  return raw.length === 6 ? raw : null;
}

function syncRoomQueryParam(roomCode: string | null): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (roomCode) {
    url.searchParams.set("room", roomCode);
  } else {
    url.searchParams.delete("room");
  }
  window.history.replaceState({}, "", url.toString());
}

export function ShareWorkspace() {
  const peers = useShareStore((s) => s.peers);
  const activeRoomCode = useShareStore((s) => s.activeRoomCode);
  const draggingOverWindow = useShareStore((s) => s.draggingOverWindow);
  const dragOverPeerId = useShareStore((s) => s.dragOverPeerId);
  const setRoomModalOpen = useShareStore((s) => s.setRoomModalOpen);
  const setTextTargetPeerId = useShareStore((s) => s.setTextTargetPeerId);
  const setDraggingOverWindow = useShareStore((s) => s.setDraggingOverWindow);
  const setDragOverPeerId = useShareStore((s) => s.setDragOverPeerId);

  const signalingRef = React.useRef<SignalingClient | null>(null);
  const webrtcRef = React.useRef<WebRtcManager | null>(null);
  const webrtcPromiseRef = React.useRef<Promise<WebRtcManager> | null>(null);
  const pendingSignalQueueRef = React.useRef<
    Array<
      | { kind: "signal"; from: string; payload: SignalPayload }
      | { kind: "relay"; from: string; payload: RelayPayload }
    >
  >([]);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const pendingFileTargetRef = React.useRef<PeerInfo | null>(null);
  const dragCounterRef = React.useRef(0);

  // Lazy-loads the WebRTC engine on first signal or user transfer so initial LCP stays fast
  const getWebRtcManager = React.useCallback(async (): Promise<WebRtcManager> => {
    if (webrtcRef.current) return webrtcRef.current;
    if (!webrtcPromiseRef.current) {
      webrtcPromiseRef.current = import("@/lib/webrtc/manager").then(
        ({ WebRtcManager: Manager }) => {
          const manager = new Manager({
            getSelfPeerId: () => useShareStore.getState().peerId,
            getPeerName: (peerId) =>
              useShareStore
                .getState()
                .peers.find((p) => p.id === peerId)?.displayName ?? "Peer",
            getPeerColor: (peerId) =>
              useShareStore
                .getState()
                .peers.find((p) => p.id === peerId)?.avatarColor ?? "#01cfbe",
            resolveLivePeerId: (peerId, fallbackPeerName) => {
              const livePeers = useShareStore.getState().peers;
              if (livePeers.some((p) => p.id === peerId)) return peerId;
              const byName = livePeers.find(
                (p) => p.displayName === fallbackPeerName,
              );
              return byName?.id ?? null;
            },
            sendSignal: (to, payload) => {
              signalingRef.current?.sendSignal(to, payload);
            },
            sendRelay: (to, payload) => {
              signalingRef.current?.sendRelay(to, payload);
            },
            onConnectionPathChange: (peerId, path) => {
              useShareStore.getState().setPeerPath(peerId, path);
            },
            onTransferUpsert: (session) => {
              useShareStore.getState().upsertTransfer(session);
            },
            onTransferUpdate: (id, patch) => {
              useShareStore.getState().updateTransfer(id, patch);
              if (patch.status === "completed") {
                triggerHaptic([14, 30, 18]);
              } else if (patch.status === "failed") {
                triggerHaptic([40, 20, 40]);
              }
            },
            onIncomingRequest: (req) => {
              if (req) triggerHaptic([16, 28, 16]);
              useShareStore.getState().setIncomingRequest(req);
            },
            onTextReceived: (peerId, id, text) => {
              const peerName =
                useShareStore
                  .getState()
                  .peers.find((p) => p.id === peerId)?.displayName ?? "Device";
              useShareStore.getState().addReceivedText({
                id,
                peerId,
                peerName,
                text,
                receivedAt: Date.now(),
              });
              triggerHaptic(16);
              toast.success(`Received text from ${peerName}`);
            },
            onToast: (kind, message) => {
              if (kind === "success") toast.success(message);
              else if (kind === "error") toast.error(message);
              else toast.info(message);
            },
          });
          webrtcRef.current = manager;
          const queued = pendingSignalQueueRef.current.splice(
            0,
            pendingSignalQueueRef.current.length,
          );
          for (const item of queued) {
            if (item.kind === "signal") {
              void manager.handleSignal(item.from, item.payload);
            } else {
              void manager.handleRelay(item.from, item.payload);
            }
          }
          return manager;
        },
      );
    }
    return webrtcPromiseRef.current;
  }, []);

  React.useEffect(() => {
    const identity = loadOrCreateIdentity();
    const store = useShareStore.getState();
    store.setSelf(identity);

    const initialRoom = readInitialRoomFromUrl();

    const client = new SignalingClient(
      identity,
      {
        onConnectionState: (next) => {
          useShareStore.getState().setConnectionState(next);
        },
        onWelcome: (peerId, roomCode, initialPeers) => {
          const st = useShareStore.getState();
          st.setPeerId(peerId);
          st.setActiveRoomCode(roomCode);
          st.setPeers(initialPeers);
          if (roomCode) {
            syncRoomQueryParam(roomCode);
          }
        },
        onPeerJoined: (peer) => {
          webrtcRef.current?.removePeer(peer.id);
          useShareStore.getState().upsertPeer(peer);
        },
        onPeerUpdated: (peer) => {
          useShareStore.getState().upsertPeer(peer);
        },
        onPeerLeft: (peerId) => {
          useShareStore.getState().removePeer(peerId);
          webrtcRef.current?.removePeer(peerId);
        },
        onRoomJoined: (roomCode, nextPeers) => {
          const st = useShareStore.getState();
          st.setActiveRoomCode(roomCode);
          st.setPeers(nextPeers);
          syncRoomQueryParam(roomCode);
          toast.success(`Connected to room ${roomCode}`);
        },
        onRoomLeft: (nextPeers) => {
          const st = useShareStore.getState();
          st.setActiveRoomCode(null);
          st.setPeers(nextPeers);
          syncRoomQueryParam(null);
        },
        onSignal: (fromPeerId: string, payload: SignalPayload) => {
          if (webrtcRef.current) {
            void webrtcRef.current.handleSignal(fromPeerId, payload);
          } else {
            pendingSignalQueueRef.current.push({
              kind: "signal",
              from: fromPeerId,
              payload,
            });
            void getWebRtcManager();
          }
        },
        onRelay: (fromPeerId: string, payload: RelayPayload) => {
          if (webrtcRef.current) {
            void webrtcRef.current.handleRelay(fromPeerId, payload);
          } else {
            pendingSignalQueueRef.current.push({
              kind: "relay",
              from: fromPeerId,
              payload,
            });
            void getWebRtcManager();
          }
        },
        onError: (_code, message) => {
          toast.error(message);
        },
      },
      initialRoom,
    );

    signalingRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      signalingRef.current = null;
      webrtcRef.current?.destroyAll();
      webrtcRef.current = null;
      webrtcPromiseRef.current = null;
    };
  }, [getWebRtcManager]);

  const sendFilesToPeer = React.useCallback(
    async (peer: PeerInfo, files: File[]) => {
      if (files.length === 0) return;
      const mgr = await getWebRtcManager();
      await mgr.sendFiles(peer.id, files);
    },
    [getWebRtcManager],
  );

  // Full-window drag-and-drop listeners
  React.useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes("Files");

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current += 1;
      setDraggingOverWindow(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setDraggingOverWindow(false);
        setDragOverPeerId(null);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current = 0;
      setDraggingOverWindow(false);
      setDragOverPeerId(null);

      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length === 0) return;

      const currentPeers = useShareStore.getState().peers;
      if (currentPeers.length === 1 && currentPeers[0]) {
        void sendFilesToPeer(currentPeers[0], files);
      } else if (currentPeers.length > 1) {
        toast.info("Drop directly onto the target device avatar to send.");
      } else {
        toast.info("Connect another device first, then drop your files.");
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [sendFilesToPeer, setDraggingOverWindow, setDragOverPeerId]);

  const handleSelectFilesForPeer = React.useCallback((peer: PeerInfo) => {
    pendingFileTargetRef.current = peer;
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const target = pendingFileTargetRef.current;
    pendingFileTargetRef.current = null;
    if (target && files.length > 0) {
      void sendFilesToPeer(target, files);
    }
  };

  const handleIdentityChange = React.useCallback(
    (displayName: string, avatarColor: string) => {
      const current = useShareStore.getState().self;
      if (!current) return;
      const updated = { ...current, displayName, avatarColor };
      useShareStore.getState().setSelf(updated);
      signalingRef.current?.updateIdentity(updated);
    },
    [],
  );

  const handleAcceptIncoming = React.useCallback(
    async (transferId: string) => {
      const req = useShareStore.getState().incomingRequest;
      if (!req || req.transferId !== transferId) return;

      const targets = await prepareSaveTargetsOnUserGesture(
        req.files.map((f) => ({ name: f.name, size: f.size })),
      );
      if (targets === "cancelled") {
        // User cancelled the native folder/save picker; keep dialog open or decline cleanly
        return;
      }

      const mgr = await getWebRtcManager();
      await mgr.acceptIncomingTransfer(transferId, targets);
    },
    [getWebRtcManager],
  );

  const handleDeclineIncoming = React.useCallback((transferId: string) => {
    webrtcRef.current?.declineIncomingTransfer(transferId);
  }, []);

  const handleCancelTransfer = React.useCallback((transferId: string) => {
    webrtcRef.current?.cancelTransfer(transferId);
  }, []);

  const handleRetryTransfer = React.useCallback(
    async (transferId: string) => {
      const mgr = await getWebRtcManager();
      await mgr.retryOutgoingTransfer(transferId);
    },
    [getWebRtcManager],
  );

  const handleSendText = React.useCallback(
    async (peerId: string, text: string): Promise<boolean> => {
      const mgr = await getWebRtcManager();
      return mgr.sendText(peerId, text);
    },
    [getWebRtcManager],
  );

  const handleCreateRoom = React.useCallback(() => {
    signalingRef.current?.createRoom();
  }, []);

  const handleJoinRoom = React.useCallback((code: string) => {
    signalingRef.current?.joinRoom(code);
  }, []);

  const handleLeaveRoom = React.useCallback(() => {
    signalingRef.current?.leaveRoom();
  }, []);

  const hoveredPeerName =
    peers.find((p) => p.id === dragOverPeerId)?.displayName ?? null;

  return (
    <div className="relative flex flex-1 flex-col items-center pb-12 pt-5 sm:pt-7">
      <DragOverlay
        visible={draggingOverWindow}
        peerCount={peers.length}
        hoveredPeerName={hoveredPeerName}
      />

      {/* Hidden multi-file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInputChange}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Top action bar */}
      <div className="z-20 flex w-full max-w-4xl items-center justify-end gap-2 px-4">
        {activeRoomCode && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              triggerHaptic(10);
              handleLeaveRoom();
            }}
            className="rounded-full text-muted-foreground hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave
          </Button>
        )}
        <Button
          type="button"
          variant={activeRoomCode ? "secondary" : "default"}
          size="sm"
          onClick={() => {
            triggerHaptic(10);
            setRoomModalOpen(true);
          }}
          className="rounded-full px-4"
        >
          <QrCode className="h-4 w-4" />
          {activeRoomCode
            ? `Room ${activeRoomCode.slice(0, 3)} ${activeRoomCode.slice(3)}`
            : "Pair Code / QR"}
        </Button>
      </div>

      {/* Main Radar Stage */}
      <div className="relative z-20 mt-2 w-full">
        <RadarStage
          onSelectFilesForPeer={handleSelectFilesForPeer}
          onDropFilesOnPeer={(peer, files) => {
            void sendFilesToPeer(peer, files);
          }}
          onOpenTextForPeer={(peer) => setTextTargetPeerId(peer.id)}
          onIdentityChange={handleIdentityChange}
        />
      </div>

      {/* Active & recent transfers */}
      <div className="relative z-20 w-full">
        <TransferDock
          onCancel={handleCancelTransfer}
          onRetry={(id) => {
            void handleRetryTransfer(id);
          }}
        />
        <ReceivedTextTray />
      </div>

      {/* Thumb-reachable quick action bar on mobile when a peer is ready */}
      {(() => {
        const singlePeer = peers.length === 1 ? peers[0] : undefined;
        if (!singlePeer) return null;
        return (
          <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border-strong bg-surface-elevated/95 p-1.5 shadow-[var(--shadow-floating)] backdrop-blur-md sm:hidden">
            <Button
              type="button"
              size="sm"
              className="rounded-full px-4"
              onClick={() => handleSelectFilesForPeer(singlePeer)}
            >
              <Send className="h-3.5 w-3.5" />
              Send to {singlePeer.displayName}
            </Button>
          </div>
        );
      })()}

      {/* Privacy micro-bar */}
      <div className="z-20 mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          DTLS-encrypted WebRTC DataChannel
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Files stream peer-to-peer &middot; Zero server storage
        </span>
      </div>

      {/* Modals & Sheets */}
      <IncomingRequestSheet
        onAccept={(id) => {
          void handleAcceptIncoming(id);
        }}
        onDecline={handleDeclineIncoming}
      />

      <TextShareDialog onSendText={handleSendText} />

      <RoomConnectDialog
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onLeaveRoom={handleLeaveRoom}
      />
    </div>
  );
}
