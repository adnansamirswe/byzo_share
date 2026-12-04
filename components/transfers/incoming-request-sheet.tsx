"use client";

import * as React from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { FileText, HardDriveDownload, Image as ImageIcon } from "lucide-react";
import { useShareStore } from "@/store/use-share-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/device-identity";
import { formatBytes, triggerHaptic } from "@/lib/utils";
import { supportsFileSystemAccess } from "@/lib/webrtc/disk-writer";

interface IncomingRequestSheetProps {
  onAccept: (transferId: string) => void;
  onDecline: (transferId: string) => void;
}

export function IncomingRequestSheet({
  onAccept,
  onDecline,
}: IncomingRequestSheetProps) {
  const request = useShareStore((s) => s.incomingRequest);
  const hasFsa = React.useSyncExternalStore(
    () => () => {},
    supportsFileSystemAccess,
    () => false,
  );

  return (
    <Dialog
      open={Boolean(request)}
      onOpenChange={(open) => {
        if (!open && request) {
          onDecline(request.transferId);
        }
      }}
    >
      <DialogContent hideClose>
        {request && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
          >
            <DialogHeader className="pr-0">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold text-[#071210]"
                  style={{ backgroundColor: request.peerColor }}
                >
                  {getInitials(request.peerName)}
                </span>
                <div className="min-w-0">
                  <DialogTitle className="truncate">
                    {request.peerName} wants to send{" "}
                    {request.files.length === 1
                      ? "a file"
                      : `${request.files.length} files`}
                  </DialogTitle>
                  <DialogDescription className="tabular-telemetry">
                    Total size: {formatBytes(request.totalBytes)}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <ul className="mt-4 max-h-52 space-y-2 overflow-y-auto pr-1">
              {request.files.map((file) => (
                <li
                  key={file.id}
                  className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-background/60 p-2.5"
                >
                  {file.thumbnailUrl ? (
                    <Image
                      src={file.thumbnailUrl}
                      alt={`Preview of ${file.name}`}
                      width={44}
                      height={44}
                      unoptimized
                      className="h-11 w-11 shrink-0 rounded-[var(--radius-sm)] border border-border object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-muted text-muted-foreground">
                      {file.mimeType.startsWith("image/") ? (
                        <ImageIcon className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {file.name}
                    </p>
                    <p className="tabular-telemetry text-xs text-muted-foreground">
                      {formatBytes(file.size)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <HardDriveDownload
                className="h-3.5 w-3.5 shrink-0 text-accent"
                aria-hidden="true"
              />
              <span>
                {hasFsa
                  ? "Streams directly to your chosen folder on disk."
                  : "Streams peer-to-peer directly to your downloads."}
              </span>
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => {
                  triggerHaptic(14);
                  onDecline(request.transferId);
                }}
              >
                Decline
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  triggerHaptic([14, 24, 14]);
                  onAccept(request.transferId);
                }}
              >
                Accept
              </Button>
            </div>
          </motion.div>
        )}
      </DialogContent>
    </Dialog>
  );
}
