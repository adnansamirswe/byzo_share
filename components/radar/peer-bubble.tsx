"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Laptop,
  Smartphone,
  Tablet,
  MessageSquareText,
  Zap,
  Globe,
  Wifi,
  Check,
  AlertCircle,
} from "lucide-react";
import type { PeerInfo } from "@/lib/signaling-client/types";
import type { ConnectionPath, TransferSession } from "@/store/use-share-store";
import { getInitials } from "@/lib/device-identity";
import { cn, triggerHaptic } from "@/lib/utils";

interface PeerBubbleProps {
  peer: PeerInfo;
  index: number;
  connectionPath: ConnectionPath;
  activeTransfer?: TransferSession;
  isDragOver: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  onToggleSelect: (peerId: string) => void;
  onSelectFiles: (peer: PeerInfo) => void;
  onDropFiles: (peer: PeerInfo, files: File[]) => void;
  onOpenText: (peer: PeerInfo) => void;
  onDragHoverChange: (peerId: string | null) => void;
}

const RING_SIZE = 86;
const STROKE_WIDTH = 3.5;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function PeerBubble({
  peer,
  index,
  connectionPath,
  activeTransfer,
  isDragOver,
  selectionMode,
  isSelected,
  onToggleSelect,
  onSelectFiles,
  onDropFiles,
  onOpenText,
  onDragHoverChange,
}: PeerBubbleProps) {
  const prefersReducedMotion = useReducedMotion();

  const progress =
    activeTransfer && activeTransfer.totalBytes > 0
      ? Math.min(
          1,
          activeTransfer.transferredBytes / activeTransfer.totalBytes,
        )
      : 0;
  const isTransferring = activeTransfer?.status === "transferring";
  const isPending = activeTransfer?.status === "connecting";
  const isCompleted = activeTransfer?.status === "completed";
  const isFailed =
    activeTransfer?.status === "failed" ||
    activeTransfer?.status === "cancelled";

  const DeviceIcon =
    peer.deviceType === "mobile"
      ? Smartphone
      : peer.deviceType === "tablet"
        ? Tablet
        : Laptop;

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) {
      onDragHoverChange(peer.id);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      onDragHoverChange(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onDragHoverChange(null);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      triggerHaptic([12, 24, 12]);
      onDropFiles(peer, files);
    }
  };

  const idleFloat =
    prefersReducedMotion || isDragOver
      ? { y: 0 }
      : {
          y: [0, -5, 0],
          transition: {
            duration: 3.8 + (index % 3) * 0.7,
            repeat: Infinity,
            ease: "easeInOut" as const,
            delay: (index % 4) * 0.35,
          },
        };

  return (
    <motion.div
      layout
      layoutId={`peer-${peer.id}`}
      initial={{ opacity: 0, scale: 0.65 }}
      animate={{
        opacity: 1,
        scale: isDragOver ? 1.12 : 1,
        x: isFailed && !prefersReducedMotion ? [0, -6, 6, -4, 4, 0] : 0,
      }}
      exit={{ opacity: 0, scale: 0.6 }}
      transition={{
        type: "spring",
        stiffness: 360,
        damping: 28,
        mass: 0.9,
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="group relative flex flex-col items-center select-none"
    >
      <motion.div animate={idleFloat} className="relative flex flex-col items-center">
        {/* Drop-target or active transfer glow ring */}
        {(isDragOver || isTransferring || isPending) && (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{
              opacity: isDragOver ? 1 : [0.35, 0.7, 0.35],
              scale: isDragOver ? 1.25 : [1.06, 1.18, 1.06],
            }}
            exit={{ opacity: 0 }}
            transition={
              isDragOver
                ? { duration: 0.2 }
                : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
            }
            className="pointer-events-none absolute -inset-1.5 rounded-full border border-accent/60 bg-accent-soft/45 blur-[1px]"
          />
        )}

        <div
          data-beam-node={`peer-${peer.id}`}
          className="relative flex items-center justify-center"
        >
          {/* Circular SVG transfer progress ring */}
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            className="pointer-events-none -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="var(--border)"
              strokeWidth={STROKE_WIDTH}
            />
            {(isTransferring || isPending || isCompleted || isFailed) && (
              <motion.circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={
                  isFailed
                    ? "var(--danger)"
                    : isPending
                      ? "var(--relay)"
                      : "var(--accent)"
                }
                strokeWidth={STROKE_WIDTH}
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                initial={{ strokeDashoffset: CIRCUMFERENCE }}
                animate={{
                  strokeDashoffset: isCompleted
                    ? 0
                    : isPending
                      ? CIRCUMFERENCE * 0.72
                      : CIRCUMFERENCE * (1 - progress),
                }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              />
            )}
          </svg>

          {/* Main interactive avatar button */}
          <motion.button
            type="button"
            whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              triggerHaptic(12);
              if (selectionMode) {
                onToggleSelect(peer.id);
              } else {
                onSelectFiles(peer);
              }
            }}
            aria-pressed={selectionMode ? isSelected : undefined}
            aria-label={
              selectionMode
                ? `${isSelected ? "Deselect" : "Select"} ${peer.displayName}`
                : `Send files to ${peer.displayName} (${peer.osName})`
            }
            className={cn(
              "absolute flex h-[70px] w-[70px] cursor-pointer flex-col items-center justify-center rounded-full border-2 transition-shadow",
              isDragOver || isSelected
                ? "border-accent shadow-[0_0_28px_var(--accent-glow)]"
                : "border-surface shadow-[var(--shadow-floating)]",
            )}
            style={{
              backgroundColor: peer.avatarColor,
              color: "#071210",
            }}
          >
            {isCompleted ? (
              <motion.span
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/20 text-[#071210]"
              >
                <Check className="h-5 w-5 stroke-[2.75]" />
              </motion.span>
            ) : isFailed ? (
              <AlertCircle className="h-6 w-6 text-[#3b0707]" />
            ) : isTransferring ? (
              <span className="tabular-telemetry text-sm font-bold text-[#071210]">
                {Math.round(progress * 100)}%
              </span>
            ) : (
              <>
                <span className="font-display text-lg font-bold leading-none tracking-tight">
                  {getInitials(peer.displayName)}
                </span>
                <DeviceIcon className="mt-0.5 h-3.5 w-3.5 opacity-80" />
              </>
            )}
          </motion.button>

          {/* Selection checkmark badge or quick send text button */}
          {selectionMode ? (
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-sm transition-colors",
                isSelected
                  ? "border-background bg-accent text-accent-foreground"
                  : "border-border-strong bg-surface-elevated text-transparent",
              )}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic(10);
                onOpenText(peer);
              }}
              aria-label={`Send text or clipboard to ${peer.displayName}`}
              title={`Send text to ${peer.displayName}`}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-foreground shadow-md transition-colors hover:border-accent hover:text-accent"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
            </motion.button>
          )}
        </div>

        {/* Peer label card */}
        <div className="mt-2 flex flex-col items-center text-center">
          <span className="max-w-[132px] truncate font-display text-sm font-semibold text-foreground">
            {peer.displayName}
          </span>
          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1">
            <span className="text-[11px] text-muted-foreground">
              {peer.osName}
            </span>
            {peer.via === "room" && (
              <span className="rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-accent">
                Room
              </span>
            )}
            {connectionPath === "local" && (
              <span
                title="Direct transfer over your local Wi-Fi / LAN"
                className="inline-flex items-center gap-0.5 rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-accent"
              >
                <Wifi className="h-2.5 w-2.5" aria-hidden="true" />
                Local Wi-Fi
              </span>
            )}
            {connectionPath === "direct" && (
              <span
                title="Direct peer-to-peer connection"
                className="inline-flex items-center gap-0.5 rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-accent"
              >
                <Zap className="h-2.5 w-2.5" aria-hidden="true" />
                Direct P2P
              </span>
            )}
            {connectionPath === "relayed" && (
              <span
                title="End-to-end encrypted transfer via Internet relay"
                className="inline-flex items-center gap-0.5 rounded-full bg-relay-soft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-relay"
              >
                <Globe className="h-2.5 w-2.5" aria-hidden="true" />
                Via Internet
              </span>
            )}
          </div>
          {isDragOver && (
            <span className="mt-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-foreground">
              Drop to send
            </span>
          )}
          {!isDragOver && (isTransferring || isPending) && activeTransfer && (
            <span className="mt-1 rounded-full border border-accent/35 bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-medium text-accent">
              {activeTransfer.direction === "incoming"
                ? "Sending to you"
                : isPending
                  ? "Connecting"
                  : "Receiving"}
            </span>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
