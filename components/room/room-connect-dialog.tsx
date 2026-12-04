"use client";

import * as React from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Link2,
  LogOut,
  QrCode,
  Share2,
  Hash,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { useShareStore } from "@/store/use-share-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { triggerHaptic } from "@/lib/utils";

interface RoomConnectDialogProps {
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
}

export function RoomConnectDialog({
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
}: RoomConnectDialogProps) {
  const open = useShareStore((s) => s.roomModalOpen);
  const setOpen = useShareStore((s) => s.setRoomModalOpen);
  const activeRoomCode = useShareStore((s) => s.activeRoomCode);

  const [tab, setTab] = React.useState<"host" | "join">("host");
  const [digits, setDigits] = React.useState<string[]>(["", "", "", "", "", ""]);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  const canNativeShare = React.useSyncExternalStore(
    () => () => {},
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false,
  );

  React.useEffect(() => {
    if (open && tab === "host" && !activeRoomCode) {
      onCreateRoom();
    }
  }, [open, tab, activeRoomCode, onCreateRoom]);

  const shareUrl = React.useMemo(() => {
    if (!activeRoomCode || typeof window === "undefined") return "";
    return `${window.location.origin}/?room=${activeRoomCode}`;
  }, [activeRoomCode]);

  const copyCode = async () => {
    if (!activeRoomCode) return;
    try {
      await navigator.clipboard.writeText(activeRoomCode);
      setCopiedCode(true);
      triggerHaptic(12);
      toast.success("Room code copied");
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      toast.error("Could not copy room code.");
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      triggerHaptic(12);
      toast.success("Share link copied");
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const nativeShare = async () => {
    if (!shareUrl || !activeRoomCode) return;
    try {
      await navigator.share({
        title: "Join my Byzo Share room",
        text: `Connect directly on Byzo Share with code ${activeRoomCode}`,
        url: shareUrl,
      });
      triggerHaptic(12);
    } catch {
      // User dismissed native share sheet
    }
  };

  const submitCode = (code: string) => {
    const clean = code.replace(/\D/g, "").slice(0, 6);
    if (clean.length !== 6) {
      toast.error("Enter all 6 digits to join a room.");
      return;
    }
    triggerHaptic(14);
    onJoinRoom(clean);
    setDigits(["", "", "", "", "", ""]);
    setOpen(false);
  };

  const handleDigitChange = (index: number, raw: string) => {
    const onlyDigits = raw.replace(/\D/g, "");
    if (!onlyDigits) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    // Handle paste of multiple digits
    if (onlyDigits.length > 1) {
      const filled = onlyDigits.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      for (let i = 0; i < filled.length; i += 1) {
        next[i] = filled[i] ?? "";
      }
      setDigits(next);
      const focusIdx = Math.min(filled.length, 5);
      inputRefs.current[focusIdx]?.focus();
      if (filled.length === 6) {
        submitCode(next.join(""));
      }
      return;
    }

    const next = [...digits];
    next[index] = onlyDigits[0] ?? "";
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
    const joined = next.join("");
    if (joined.length === 6) {
      submitCode(joined);
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    const match = pasted.match(/(\d{6})/);
    if (match && match[1]) {
      e.preventDefault();
      const chars = match[1].split("");
      setDigits(chars);
      submitCode(match[1]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pair Any Device</DialogTitle>
          <DialogDescription>
            Connect across different Wi-Fi networks or cellular using a private
            6-digit code, QR scan, or direct link.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v === "join" ? "join" : "host")}
          className="mt-4"
        >
          <TabsList>
            <TabsTrigger value="host">
              <QrCode className="h-4 w-4" />
              Host &amp; QR
            </TabsTrigger>
            <TabsTrigger value="join">
              <Hash className="h-4 w-4" />
              Enter Code
            </TabsTrigger>
          </TabsList>

          <TabsContent value="host" className="space-y-4">
            <div className="flex flex-col items-center rounded-[var(--radius-lg)] border border-border bg-background/60 p-4">
              {activeRoomCode ? (
                <>
                  <div className="rounded-[var(--radius-md)] bg-white p-3 shadow-sm">
                    <QRCodeSVG
                      value={shareUrl || `https://share.byzo.cc/?room=${activeRoomCode}`}
                      size={168}
                      level="M"
                      bgColor="#ffffff"
                      fgColor="#0b0d0e"
                    />
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <span className="tabular-telemetry text-3xl font-bold tracking-[0.22em] text-foreground">
                      {activeRoomCode.slice(0, 3)} {activeRoomCode.slice(3)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={copyCode}
                      aria-label="Copy 6-digit room code"
                    >
                      {copiedCode ? (
                        <Check className="h-4 w-4 text-accent" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>

                  <p className="mt-1 text-center text-xs text-muted-foreground">
                    Scan with a phone camera or enter these 6 digits on the
                    other device.
                  </p>
                </>
              ) : (
                <div className="flex h-[224px] w-full flex-col items-center justify-center gap-3">
                  <div className="h-40 w-40 animate-pulse rounded-[var(--radius-md)] bg-muted" />
                  <span className="text-xs text-muted-foreground">
                    Generating private room code...
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={copyLink}
                disabled={!activeRoomCode}
              >
                {copiedLink ? (
                  <>
                    <Check className="h-4 w-4 text-accent" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4" />
                    Copy Link
                  </>
                )}
              </Button>

              {canNativeShare ? (
                <Button
                  type="button"
                  onClick={nativeShare}
                  disabled={!activeRoomCode}
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    triggerHaptic(10);
                    onCreateRoom();
                  }}
                >
                  <RefreshCw className="h-4 w-4" />
                  New Code
                </Button>
              )}
            </div>

            {activeRoomCode && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  triggerHaptic(12);
                  onLeaveRoom();
                  setOpen(false);
                }}
                className="w-full text-muted-foreground hover:text-danger"
              >
                <LogOut className="h-3.5 w-3.5" />
                Leave Room {activeRoomCode}
              </Button>
            )}
          </TabsContent>

          <TabsContent value="join" className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitCode(digits.join(""));
              }}
              className="space-y-4"
            >
              <div className="flex justify-center gap-2">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(index, e)}
                    onPaste={handlePaste}
                    aria-label={`Room code digit ${index + 1}`}
                    className="tabular-telemetry h-14 w-11 rounded-[var(--radius-md)] border border-border-strong bg-background text-center text-xl font-bold text-foreground transition-colors focus:border-accent focus:outline-none sm:w-12"
                  />
                ))}
              </div>

              <p className="text-center text-xs text-muted-foreground">
                Paste a 6-digit code or a full share link into any box.
              </p>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={digits.join("").length < 6}
              >
                Join Room
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
