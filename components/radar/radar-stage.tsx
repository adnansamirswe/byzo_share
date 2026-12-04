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
  onDropFilesOnPeer: (peer: PeerInfo, files: File[]) => void;
  onOpenTextForPeer: (peer: PeerInfo) => void;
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
  onDropFilesOnPeer,
  onOpenTextForPeer,
  onIdentityChange,
}: RadarStageProps) {
  const self = useShareStore((s) => s.self);
  const connectionState = useShareStore((s) => s.connectionState);
  const peers = useShareStore((s) => s.peers);
  const peerPaths = useShareStore((s) => s.peerPaths);
  const transfers = useShareStore((s) => s.transfers);
  const dragOverPeerId = useShareStore((s) => s.dragOverPeerId);
  const setDragOverPeerId = useShareStore((s) => s.setDragOverPeerId);

  const [editOpen, setEditOpen] = React.useState(false);
  const [draftName, setDraftName] = React.useState("");
  const [draftColor, setDraftColor] = React.useState<string>(AVATAR_COLORS[0]);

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

  return (
    <section
      aria-label="Nearby devices radar"
      className="relative flex w-full flex-col items-center justify-center"
    >
      {/* Fixed-height sonar stage prevents layout shift */}
      <div className="relative flex h-[410px] w-full max-w-[640px] items-center justify-center sm:h-[460px]">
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
                    t.status === "pending-acceptance" ||
                    (t.completedAt && Date.now() - t.completedAt < 5000)),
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
                    onSelectFiles={onSelectFilesForPeer}
                    onDropFiles={onDropFilesOnPeer}
                    onOpenText={onOpenTextForPeer}
                    onDragHoverChange={setDragOverPeerId}
                  />
                </div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Empty state / quick hint below radar */}
      <div className="mt-1 min-h-[44px] w-full max-w-md px-4 text-center">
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
              Tap any device to pick files, drag and drop directly onto an
              avatar, or click the message icon to share clipboard text.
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
