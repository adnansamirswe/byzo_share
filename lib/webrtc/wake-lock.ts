interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
}

class TransferWakeLock {
  private sentinel: WakeLockSentinelLike | null = null;
  private activeCount = 0;
  private visibilityBound = false;

  async acquire(): Promise<void> {
    this.activeCount += 1;
    if (this.activeCount === 1) {
      this.bindVisibility();
      await this.requestLock();
    }
  }

  async release(): Promise<void> {
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (this.activeCount === 0 && this.sentinel) {
      try {
        await this.sentinel.release();
      } catch {
        // Ignore wake lock release errors
      }
      this.sentinel = null;
    }
  }

  private bindVisibility(): void {
    if (this.visibilityBound || typeof document === "undefined") return;
    this.visibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && this.activeCount > 0) {
        void this.requestLock();
      }
    });
  }

  private async requestLock(): Promise<void> {
    if (typeof navigator === "undefined") return;
    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock || this.sentinel) return;
    try {
      const sentinel = await nav.wakeLock.request("screen");
      this.sentinel = sentinel;
      sentinel.addEventListener("release", () => {
        if (this.sentinel === sentinel) {
          this.sentinel = null;
        }
      });
    } catch {
      // Wake Lock may be denied by battery saver or unsupported browser
    }
  }
}

export const transferWakeLock = new TransferWakeLock();
