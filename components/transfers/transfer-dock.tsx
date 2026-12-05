"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  FileText,
  Image as ImageIcon,
  RotateCcw,
  X,
  Zap,
  Globe,
  Wifi,
  ArrowUpRight,
  ArrowDownLeft,
  AlertTriangle,
  Check,
} from "lucide-react";
import { useShareStore, type TransferSession } from "@/store/use-share-store";
import { AnimatedNumber } from "@/components/transfers/animated-number";
import { ConfettiBurst } from "@/components/transfers/confetti-burst";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatBytes, formatEta, formatSpeed, triggerHaptic } from "@/lib/utils";

interface TransferDockProps {
  onCancel: (transferId: string) => void;
  onRetry: (transferId: string) => void;
}

const formatPercent = (v: number) => `${Math.round(v)}%`;

function CheckmarkDraw() {
  return (
    <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-accent">
      <ConfettiBurst />
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <motion.path
          d="M5 13l4 4L19 7"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.36, ease: "easeOut" }}
        />
      </svg>
    </div>
  );
}

function TransferCard({
  transfer,
  onCancel,
  onRetry,
  onDismiss,
}: {
  transfer: TransferSession;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const percent =
    transfer.totalBytes > 0
      ? Math.min(100, (transfer.transferredBytes / transfer.totalBytes) * 100)
      : transfer.status === "completed"
        ? 100
        : 0;

  const isFailed =
    transfer.status === "failed" || transfer.status === "cancelled";
  const isCompleted = transfer.status === "completed";
  const isActive =
    transfer.status === "transferring" || transfer.status === "connecting";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        x: isFailed && !prefersReducedMotion ? [0, -7, 7, -5, 5, 0] : 0,
      }}
      exit={{ opacity: 0, y: 12, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className={cn(
        "glass-panel rounded-[var(--radius-lg)] p-4",
        isFailed && "border-danger/45 bg-[color-mix(in_srgb,var(--danger-soft)_45%,var(--surface-glass))]",
        isCompleted && "border-accent/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {isCompleted ? (
            <CheckmarkDraw />
          ) : isFailed ? (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
          ) : (
            <motion.div
              animate={
                !prefersReducedMotion && transfer.status === "transferring"
                  ? {
                      y:
                        transfer.direction === "outgoing"
                          ? [0, -2.5, 0]
                          : [0, 2.5, 0],
                    }
                  : undefined
              }
              transition={{
                duration: 1.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
            >
              {transfer.direction === "outgoing" ? (
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </motion.div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate font-display text-sm font-semibold text-foreground">
                {transfer.direction === "outgoing" ? "To" : "From"}{" "}
                {transfer.peerName}
              </h3>
              {transfer.connectionPath === "local" && (
                <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                  <Wifi className="h-2.5 w-2.5" aria-hidden="true" />
                  Local Wi-Fi
                </Badge>
              )}
              {transfer.connectionPath === "direct" && (
                <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                  <Zap className="h-2.5 w-2.5" aria-hidden="true" />
                  Direct P2P
                </Badge>
              )}
              {transfer.connectionPath === "relayed" && (
                <Badge variant="relay" className="px-1.5 py-0 text-[10px]">
                  <Globe className="h-2.5 w-2.5" aria-hidden="true" />
                  Via Internet
                </Badge>
              )}
            </div>

            <p className="mt-0.5 text-xs text-muted-foreground">
              {transfer.status === "connecting" && "Connecting..."}
              {transfer.status === "transferring" &&
                `${formatBytes(transfer.transferredBytes)} of ${formatBytes(transfer.totalBytes)}`}
              {transfer.status === "completed" &&
                `Completed · ${formatBytes(transfer.totalBytes)}`}
              {isFailed && (transfer.errorMessage || "Transfer did not finish")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {isFailed && transfer.direction === "outgoing" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                triggerHaptic(12);
                onRetry(transfer.id);
              }}
              className="h-8 min-h-[32px] px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </Button>
          )}
          {isActive ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                triggerHaptic(12);
                onCancel(transfer.id);
              }}
              className="h-8 min-h-[32px] px-2 text-xs text-muted-foreground hover:text-danger"
            >
              Cancel
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => onDismiss(transfer.id)}
              aria-label="Dismiss transfer card"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live progress bar & smooth tweened telemetry */}
      {(transfer.status === "transferring" ||
        transfer.status === "connecting" ||
        isCompleted) && (
        <div className="mt-3 space-y-1.5">
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              className={cn(
                "relative h-full overflow-hidden rounded-full",
                transfer.status === "connecting"
                  ? "bg-accent/55"
                  : "bg-accent",
              )}
              initial={{ width: "0%" }}
              animate={{
                width:
                  transfer.status === "connecting" ? "14%" : `${percent}%`,
              }}
              transition={{ type: "spring", stiffness: 160, damping: 24 }}
            >
              {!isCompleted && (
                <span
                  aria-hidden="true"
                  className="animate-progress-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              )}
            </motion.div>
          </div>

          <div className="tabular-telemetry flex items-center justify-between text-[11px] text-muted-foreground">
            <AnimatedNumber value={percent} format={formatPercent} />
            {transfer.status === "transferring" ? (
              <div className="flex items-center gap-3">
                <AnimatedNumber
                  value={transfer.speedBps}
                  format={formatSpeed}
                  className="text-foreground"
                />
                <span>
                  ETA{" "}
                  <AnimatedNumber
                    value={transfer.etaSeconds}
                    format={formatEta}
                  />
                </span>
              </div>
            ) : transfer.status === "completed" ? (
              <span className="text-accent">Saved</span>
            ) : (
              <span>Connecting</span>
            )}
          </div>
        </div>
      )}

      {/* Staggered file cards with image thumbnails & live per-file status */}
      <ul className="mt-3 space-y-1.5">
        {transfer.files.slice(0, 4).map((file, idx) => {
          const fileDone =
            isCompleted ||
            (transfer.status === "transferring" &&
              idx < transfer.currentFileIndex);
          const fileCurrent =
            transfer.status === "transferring" &&
            idx === transfer.currentFileIndex;

          return (
            <motion.li
              key={file.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: idx * 0.045,
                duration: 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={cn(
                "flex items-center gap-2.5 rounded-[var(--radius-sm)] border px-2.5 py-1.5 transition-colors",
                fileCurrent
                  ? "border-accent/40 bg-accent-soft/35"
                  : "border-border/70 bg-background/50",
              )}
            >
              {file.thumbnailUrl ? (
                <Image
                  src={file.thumbnailUrl}
                  alt={`Preview of ${file.name}`}
                  width={32}
                  height={32}
                  unoptimized
                  className="h-8 w-8 shrink-0 rounded object-cover border border-border"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
                  {file.mimeType.startsWith("image/") ? (
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {file.name}
                </p>
                <p className="tabular-telemetry text-[10px] text-muted-foreground">
                  {formatBytes(file.size)}
                </p>
              </div>
              {fileDone && (
                <motion.span
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
                  aria-label="File transferred"
                >
                  <Check className="h-3 w-3 stroke-[2.75]" />
                </motion.span>
              )}
              {fileCurrent && (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-accent animate-pulse motion-reduce:animate-none"
                />
              )}
            </motion.li>
          );
        })}
        {transfer.files.length > 4 && (
          <li className="px-2 text-[11px] text-muted-foreground">
            +{transfer.files.length - 4} more files
          </li>
        )}
      </ul>
    </motion.article>
  );
}

export function TransferDock({ onCancel, onRetry }: TransferDockProps) {
  const transfers = useShareStore((s) => s.transfers);
  const dismissTransfer = useShareStore((s) => s.dismissTransfer);

  if (transfers.length === 0) return null;

  return (
    <section
      aria-label="Active and recent transfers"
      className="mx-auto mt-4 w-full max-w-xl space-y-3 px-4"
    >
      <AnimatePresence mode="popLayout">
        {transfers.map((transfer) => (
          <TransferCard
            key={transfer.id}
            transfer={transfer}
            onCancel={onCancel}
            onRetry={onRetry}
            onDismiss={dismissTransfer}
          />
        ))}
      </AnimatePresence>
    </section>
  );
}
