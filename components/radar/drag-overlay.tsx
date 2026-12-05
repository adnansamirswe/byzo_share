"use client";

import { AnimatePresence, motion } from "motion/react";
import { UploadCloud } from "lucide-react";

interface DragOverlayProps {
  visible: boolean;
  peerCount: number;
  selectedCount: number;
  hoveredPeerName: string | null;
}

export function DragOverlay({
  visible,
  peerCount,
  selectedCount,
  hoveredPeerName,
}: DragOverlayProps) {
  const dropHint = hoveredPeerName
    ? `Release to send to ${hoveredPeerName}`
    : selectedCount > 0
      ? `Release to send to ${selectedCount} selected ${selectedCount === 1 ? "device" : "devices"}`
      : peerCount === 1
        ? "Release to send directly"
        : peerCount > 1
          ? `Release to send to all ${peerCount} devices, or drop on one avatar`
          : "Drop files once another device joins your radar";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-md"
          aria-hidden="true"
        >
          <div className="relative h-[calc(100%-2rem)] w-[calc(100%-2rem)] rounded-[var(--radius-xl)]">
            <svg
              className="absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
            >
              <rect
                x="2"
                y="2"
                width="calc(100% - 4px)"
                height="calc(100% - 4px)"
                rx="20"
                ry="20"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeDasharray="10 8"
                className="animate-dash-march"
              />
            </svg>

            <div className="absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-accent/40 bg-surface-elevated/95 px-5 py-2.5 text-sm font-medium text-foreground shadow-[var(--shadow-floating)]">
              <UploadCloud className="h-4 w-4 text-accent" />
              <span>{dropHint}</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
