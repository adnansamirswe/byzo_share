"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { ClipboardPaste, Copy, Check, Send, X, MessageSquareText } from "lucide-react";
import { toast } from "sonner";
import { useShareStore } from "@/store/use-share-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { triggerHaptic } from "@/lib/utils";

interface TextShareDialogProps {
  onSendText: (peerId: string, text: string) => Promise<boolean>;
}

export function TextShareDialog({ onSendText }: TextShareDialogProps) {
  const targetPeerId = useShareStore((s) => s.textTargetPeerId);
  const setTextTargetPeerId = useShareStore((s) => s.setTextTargetPeerId);
  const peers = useShareStore((s) => s.peers);
  const [text, setText] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const targetPeer = peers.find((p) => p.id === targetPeerId) ?? null;

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        triggerHaptic(10);
      } else {
        toast.info("Clipboard is empty.");
      }
    } catch {
      toast.error("Clipboard permission denied. Paste manually with Ctrl/Cmd+V.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPeer || !text.trim() || sending) return;
    setSending(true);
    const ok = await onSendText(targetPeer.id, text);
    setSending(false);
    if (ok) {
      setText("");
      setTextTargetPeerId(null);
      triggerHaptic(16);
    }
  };

  return (
    <Dialog
      open={Boolean(targetPeer)}
      onOpenChange={(open) => {
        if (!open) setTextTargetPeerId(null);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Send Text to {targetPeer?.displayName ?? "Device"}
          </DialogTitle>
          <DialogDescription>
            Sent directly peer-to-peer over an encrypted WebRTC data channel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <textarea
            rows={4}
            maxLength={64_000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste a link, code snippet, or note..."
            className="w-full resize-none rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
            required
          />

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handlePaste}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste Clipboard
            </Button>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setTextTargetPeerId(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={sending || !text.trim()}>
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send Text"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReceivedTextTray() {
  const receivedTexts = useShareStore((s) => s.receivedTexts);
  const dismissReceivedText = useShareStore((s) => s.dismissReceivedText);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  if (receivedTexts.length === 0) return null;

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      triggerHaptic(12);
      toast.success("Copied to clipboard");
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      toast.error("Could not copy automatically.");
    }
  };

  return (
    <section
      aria-label="Received text messages"
      className="mx-auto mt-4 w-full max-w-xl space-y-2.5 px-4"
    >
      <AnimatePresence mode="popLayout">
        {receivedTexts.map((item) => (
          <motion.div
            key={item.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="glass-panel rounded-[var(--radius-lg)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-accent">
                <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clipboard from {item.peerName}</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => copyText(item.id, item.text)}
                  className="h-8 min-h-[32px] px-2.5 text-xs"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-accent" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={() => dismissReceivedText(item.id)}
                  aria-label="Dismiss text message"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <pre className="mt-2.5 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-sm)] border border-border bg-background/70 p-2.5 font-mono text-xs text-foreground">
              {item.text}
            </pre>
          </motion.div>
        ))}
      </AnimatePresence>
    </section>
  );
}
