"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Edit3,
  RefreshCw,
  Check,
  Smartphone,
  Laptop,
  Tablet,
  Send,
  CheckSquare,
  MessageSquareText,
} from "lucide-react";
import { useShareStore } from "@/store/use-share-store";
import type { PeerInfo } from "@/lib/signaling-client/types";
import {
  AVATAR_COLORS,
  generateRandomIdentityBase,
  getInitials,
  saveIdentity,
} from "@/lib/device-identity";
import { PeerBubble } from "@/components/radar/peer-bubble";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, triggerHaptic } from "@/lib/utils";

interface RadarStageProps {
  onSelectFilesForPeer: (peer: PeerInfo) => void;
  onSelectFilesForPeers: (peerIds: string[]) => void;
  onDropFilesOnPeer: (peer: PeerInfo, files: File[]) => void;
  onOpenTextForPeers: (peerIds: string[]) => void;
  onIdentityChange: (displayName: string, avatarColor: string) => void;
}

/**
 * Computes responsive polar coordinates (percentage offsets from center) for up
 * to 12 peers so bubbles never overlap the center transponder or clip horizontally.
 */
function getOrbitPosition(index: number, total: number): { x: number; y: number } {
  if (total === 1) {
    return { x: 0, y: -35 };
  }
  if (total === 2) {
    return index === 0 ? { x: -31, y: -22 } : { x: 31, y: -22 };
  }
  const innerCapacity = Math.min(total, 6);
  const isOuter = index >= innerCapacity;
  const ringIndex = isOuter ? index - innerCapacity : index;
  const ringCount = isOuter ? total - innerCapacity : innerCapacity;
  const radiusX = isOuter ? 42 : 34;
  const radiusY = isOuter ? 42 : 35;
  const startAngle = isOuter ? -Math.PI / 2 + Math.PI / ringCount : -Math.PI / 2;
  const angle = startAngle + (ringIndex / ringCount) * Math.PI * 2;
  return {
    x: Math.cos(angle) * radiusX,
    y: Math.sin(angle) * radiusY,
  };
}

export function RadarStage({
  onSelectFilesForPeer,
  onSelectFilesForPeers,
  onDropFilesOnPeer,
  onOpenTextForPeers,
  onIdentityChange,
}: RadarStageProps) {
  const self = useShareStore((s) => s.self);
  const connectionState = useShareStore((s) => s.connectionState);
  const peers = useShareStore((s) => s.peers);
  const peerPaths = useShareStore((s) => s.peerPaths);
  const transfers = useShareStore((s) => s.transfers);
  const selectionMode = useShareStore((s) => s.selectionMode);
  const selectedPeerIds = useShareStore((s) => s.selectedPeerIds);
  const setSelectionMode = useShareStore((s) => s.setSelectionMode);
  const togglePeerSelected = useShareStore((s) => s.togglePeerSelected);
  const selectAllPeers = useShareStore((s) => s.selectAllPeers);
  const dragOverPeerId = useShareStore((s) => s.dragOverPeerId);
  const setDragOverPeerId = useShareStore((s) => s.setDragOverPeerId);

  const [editOpen, setEditOpen] = React.useState(false);
  const [draftName, setDraftName] = React.useState("");
  const [draftColor, setDraftColor] = React.useState<string>(AVATAR_COLORS[0]);
  const [recentCompletedIds, setRecentCompletedIds] = React.useState<string[]>(
    [],
  );
  const seenCompletedRef = React.useRef<Set<string>>(new Set());
  const stageContainerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    for (const tx of transfers) {
      if (tx.status === "completed" && !seenCompletedRef.current.has(tx.id)) {
        seenCompletedRef.current.add(tx.id);
        const id = tx.id;
        timers.push(
          setTimeout(() => {
            setRecentCompletedIds((prev) =>
              prev.includes(id) ? prev : [...prev, id],
            );
          }, 0),
        );
        timers.push(
          setTimeout(() => {
            setRecentCompletedIds((prev) => prev.filter((item) => item !== id));
          }, 2800),
        );
      }
    }
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [transfers]);

  const openEdit = () => {
    if (!self) return;
    setDraftName(self.displayName);
    setDraftColor(self.avatarColor);
    setEditOpen(true);
    triggerHaptic(10);
  };

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim().slice(0, 36);
    if (!cleaned) return;
    saveIdentity({ displayName: cleaned, avatarColor: draftColor });
    onIdentityChange(cleaned, draftColor);
    setEditOpen(false);
    triggerHaptic(14);
  };

  const handleReroll = () => {
    const fresh = generateRandomIdentityBase();
    setDraftName(fresh.displayName);
    setDraftColor(fresh.avatarColor);
    triggerHaptic(10);
  };

  const SelfIcon =
    self?.deviceType === "mobile"
      ? Smartphone
      : self?.deviceType === "tablet"
        ? Tablet
        : Laptop;

  const isLoading = !self || (connectionState === "connecting" && peers.length === 0);

  // Active transfers to render Magic UI AnimatedBeam connections between exact circle centers
  const activeBeams = peers
    .map((peer, idx) => {
      const tx = transfers.find(
        (t) =>
          t.peerId === peer.id &&
          (t.status === "transferring" ||
            t.status === "connecting" ||
            (t.status === "completed" && recentCompletedIds.includes(t.id))),
      );
      if (!tx) return null;
      return { peer, idx, transfer: tx };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const liveIncoming = activeBeams.filter(
    (b) =>
      b.transfer.direction === "incoming" &&
      (b.transfer.status === "transferring" ||
        b.transfer.status === "connecting"),
  );
  const liveOutgoing = activeBeams.filter(
    (b) =>
      b.transfer.direction === "outgoing" &&
      (b.transfer.status === "transferring" ||
        b.transfer.status === "connecting"),
  );

  const centerActivityLabel =
    liveIncoming.length === 1 && liveIncoming[0]
      ? `Receiving from ${liveIncoming[0].peer.displayName}`
      : liveIncoming.length > 1
        ? `Receiving from ${liveIncoming.length} devices`
        : liveOutgoing.length === 1 && liveOutgoing[0]
          ? `Sending to ${liveOutgoing[0].peer.displayName}`
          : liveOutgoing.length > 1
            ? `Sending to ${liveOutgoing.length} devices`
            : null;

  return (
    <section
      aria-label="Nearby devices radar"
      className="relative flex w-full flex-col items-center justify-center"
    >
      {/* Fixed-height sonar stage prevents layout shift */}
      <div
        ref={stageContainerRef}
        className="relative flex h-[410px] w-full max-w-[640px] items-center justify-center sm:h-[460px]"
      >
        {/* Calibrated sonar rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          {/* Outer ring */}
          <div className="absolute h-[350px] w-[350px] rounded-full border border-dashed border-[var(--radar-ring)] sm:h-[420px] sm:w-[420px]" />
          {/* Middle ring */}
          <div className="absolute h-[245px] w-[245px] rounded-full border border-[var(--radar-ring)] sm:h-[296px] sm:w-[296px]" />
          {/* Inner ring */}
          <div className="absolute h-[145px] w-[145px] rounded-full border border-[var(--radar-ring)] sm:h-[172px] sm:w-[172px]" />

          {/* Crosshair hairlines */}
          <div className="absolute h-px w-[360px] bg-gradient-to-r from-transparent via-[var(--radar-ring)] to-transparent sm:w-[430px]" />
          <div className="absolute h-[360px] w-px bg-gradient-to-b from-transparent via-[var(--radar-ring)] to-transparent sm:h-[430px]" />

          {/* Continuous radar sweep */}
          <div
            className="animate-sonar-sweep absolute h-[350px] w-[350px] rounded-full sm:h-[420px] sm:w-[420px]"
            style={{
              background:
                "conic-gradient(from 0deg, var(--radar-sweep) 0deg, transparent 58deg, transparent 360deg)",
            }}
          />

          {/* Breathing origin ping waves */}
          <div className="animate-sonar-ping absolute h-[145px] w-[145px] rounded-full border border-accent/40 sm:h-[172px] sm:w-[172px]" />
          <div className="animate-sonar-ping-delayed absolute h-[145px] w-[145px] rounded-full border border-accent/30 sm:h-[172px] sm:w-[172px]" />
        </div>

        {/* Magic UI AnimatedBeam links connecting exact avatar circle centers */}
        {activeBeams.map(({ peer, idx, transfer }) => {
          const isOutgoing = transfer.direction === "outgoing";
          const isRelayed =
            transfer.connectionPath === "relayed" &&
            transfer.status !== "completed";
          const isConnecting = transfer.status === "connecting";

          return (
            <AnimatedBeam
              key={peer.id}
              containerRef={stageContainerRef}
              fromNodeId={isOutgoing ? "self" : `peer-${peer.id}`}
              toNodeId={isOutgoing ? `peer-${peer.id}` : "self"}
              curvature={idx % 2 === 0 ? 22 : -22}
              pathWidth={2}
              pathColor="rgba(255, 255, 255, 0.14)"
              gradientStartColor={isRelayed ? "#f5a623" : "#01cfbe"}
              gradientStopColor={isRelayed ? "#fde68a" : "#8bf9ee"}
              duration={isConnecting ? 2.4 : 1.4}
              dashed={isConnecting}
              className="z-10"
            />
          );
        })}

        {/* Center "You" beacon */}
        <div className="relative z-20 flex flex-col items-center">
          {isLoading ? (
            <div className="flex flex-col items-center gap-2.5">
              <div className="h-[82px] w-[82px] animate-pulse rounded-full border border-border bg-muted/70" />
              <div className="h-4 w-28 animate-pulse rounded-full bg-muted/70" />
              <div className="h-3 w-20 animate-pulse rounded-full bg-muted/50" />
            </div>
          ) : (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={openEdit}
              aria-label={`Your device: ${self.displayName}. Click to edit name or color`}
              className="group relative flex cursor-pointer flex-col items-center focus-visible:rounded-2xl"
            >
              <span
                data-beam-node="self"
                className="relative flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full border-[3px] border-background shadow-[0_0_0_2px_var(--accent),0_12px_36px_-8px_var(--accent-glow)]"
                style={{
                  backgroundColor: self.avatarColor,
                  color: "#071210",
                }}
              >
                <span className="font-display text-xl font-bold leading-none tracking-tight">
                  {getInitials(self.displayName)}
                </span>
                <SelfIcon className="mt-1 h-3.5 w-3.5 opacity-80" />
                <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-foreground shadow-sm transition-colors group-hover:border-accent group-hover:text-accent">
                  <Edit3 className="h-3 w-3" />
                </span>
              </span>

              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/90 px-3 py-1 backdrop-blur-md">
                <span className="font-display text-xs font-semibold text-foreground">
                  {self.displayName}
                </span>
                <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                  You
                </span>
              </span>
              <span className="mt-1 text-[11px] text-muted-foreground">
                {self.osName} &middot; {self.browserName}
              </span>

              <AnimatePresence>
                {centerActivityLabel && (
                  <motion.span
                    initial={{ opacity: 0, y: 4, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -2, scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent shadow-sm backdrop-blur-md"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse motion-reduce:animate-none" />
                    {centerActivityLabel}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          )}
        </div>

        {/* Orbiting nearby & room peer bubbles */}
        <div className="pointer-events-none absolute inset-0 z-20">
          <AnimatePresence mode="popLayout">
            {peers.map((peer, idx) => {
              const pos = getOrbitPosition(idx, peers.length);
              const latestTransfer = transfers.find(
                (t) =>
                  t.peerId === peer.id &&
                  (t.status === "transferring" ||
                    t.status === "connecting" ||
                    recentCompletedIds.includes(t.id)),
              );

              return (
                <div
                  key={peer.id}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${50 + pos.x}%`,
                    top: `${50 + pos.y}%`,
                  }}
                >
                  <PeerBubble
                    peer={peer}
                    index={idx}
                    connectionPath={peerPaths[peer.id] ?? "unknown"}
                    activeTransfer={latestTransfer}
                    isDragOver={dragOverPeerId === peer.id}
                    selectionMode={selectionMode}
                    isSelected={selectedPeerIds.includes(peer.id)}
                    onToggleSelect={togglePeerSelected}
                    onSelectFiles={onSelectFilesForPeer}
                    onDropFiles={onDropFilesOnPeer}
                    onOpenText={(p) => onOpenTextForPeers([p.id])}
                    onDragHoverChange={setDragOverPeerId}
                  />
                </div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Multi-device broadcast & selection controls when 2+ peers are visible */}
      {peers.length >= 2 && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 px-4">
          {selectionMode ? (
            <>
              <Button
                type="button"
                size="sm"
                disabled={selectedPeerIds.length === 0}
                onClick={() => {
                  triggerHaptic(12);
                  onSelectFilesForPeers(selectedPeerIds);
                }}
                className="rounded-full px-4"
              >
                <Send className="h-3.5 w-3.5" />
                Send Files ({selectedPeerIds.length})
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={selectedPeerIds.length === 0}
                onClick={() => {
                  triggerHaptic(10);
                  onOpenTextForPeers(selectedPeerIds);
                }}
                className="rounded-full"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                Send Text ({selectedPeerIds.length})
              </Button>
              {selectedPeerIds.length < peers.length && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    triggerHaptic(10);
                    selectAllPeers();
                  }}
                  className="rounded-full"
                >
                  Select All
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  triggerHaptic(10);
                  setSelectionMode(false);
                }}
                className="rounded-full text-muted-foreground"
              >
                Done
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  triggerHaptic(12);
                  onSelectFilesForPeers(peers.map((p) => p.id));
                }}
                className="rounded-full px-4"
              >
                <Send className="h-3.5 w-3.5" />
                Send to All ({peers.length})
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  triggerHaptic(10);
                  setSelectionMode(true);
                }}
                className="rounded-full"
              >
                <CheckSquare className="h-3.5 w-3.5 text-accent" />
                Select Devices
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  triggerHaptic(10);
                  onOpenTextForPeers(peers.map((p) => p.id));
                }}
                aria-label={`Send text to all ${peers.length} devices`}
                className="rounded-full"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                Text All
              </Button>
            </>
          )}
        </div>
      )}

      {/* Empty state / quick hint below radar */}
      <div className="mt-2 min-h-[44px] w-full max-w-md px-4 text-center">
        <AnimatePresence mode="wait">
          {peers.length === 0 ? (
            <motion.p
              key="empty"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-sm text-muted-foreground"
            >
              Open{" "}
              <span className="tabular-telemetry font-medium text-foreground">
                share.byzo.cc
              </span>{" "}
              on another device on the same network, or pair with a 6-digit
              code.
            </motion.p>
          ) : (
            <motion.p
              key="ready"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-sm text-muted-foreground"
            >
              {selectionMode
                ? "Tap devices on the radar to select multiple recipients."
                : "Tap any device to send files, drag and drop anywhere, or share with multiple devices at once."}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Edit identity dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your Device Identity</DialogTitle>
            <DialogDescription>
              Saved only in this browser&apos;s local storage and shown to peers
              in your current room.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveIdentity} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="device-name-input"
                className="text-xs font-medium text-muted-foreground"
              >
                Display Name
              </label>
              <div className="flex gap-2">
                <input
                  id="device-name-input"
                  type="text"
                  maxLength={36}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="h-11 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
                  placeholder="Swift Otter"
                  required
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={handleReroll}
                  aria-label="Generate random device name"
                  title="Generate random name"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Beacon Color
              </span>
              <div className="flex flex-wrap gap-2.5">
                {AVATAR_COLORS.map((color) => {
                  const selected = draftColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setDraftColor(color)}
                      aria-label={`Select beacon color ${color}`}
                      aria-pressed={selected}
                      className={cn(
                        "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 transition-transform active:scale-95",
                        selected
                          ? "border-foreground scale-105"
                          : "border-transparent",
                      )}
                      style={{ backgroundColor: color }}
                    >
                      {selected && (
                        <Check className="h-4 w-4 text-[#071210] stroke-[2.75]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Identity</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
