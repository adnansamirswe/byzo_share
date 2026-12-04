export interface FileStreamSink {
  mode: "sw-stream" | "blob";
  write: (chunk: ArrayBuffer) => Promise<void>;
  close: () => Promise<void>;
  abort: () => Promise<void>;
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null =
  null;

export async function ensureStreamServiceWorker(): Promise<ServiceWorker | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  if (!window.isSecureContext) return null;

  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register("/sw-stream.js", { scope: "/" })
      .catch(() => null);
  }

  const reg = await swRegistrationPromise;
  if (!reg) return null;
  const ready = await navigator.serviceWorker.ready.catch(() => null);
  return ready?.active ?? reg.active ?? null;
}

export function sanitizeFilename(name: string): string {
  const base = name
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/^\.+/, "")
    .trim();
  return base.length > 0 ? base.slice(0, 200) : "download";
}

export async function createDiskSink(options: {
  filename: string;
  size: number;
  mimeType: string;
}): Promise<FileStreamSink> {
  const safeName = sanitizeFilename(options.filename);

  // 1. Self-hosted StreamSaver Service Worker stream directly to disk
  const sw = await ensureStreamServiceWorker();
  if (sw) {
    try {
      const streamId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const channel = new MessageChannel();

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error("SW stream handshake timed out")),
          1500,
        );
        channel.port1.onmessage = (event) => {
          if (event.data?.type === "ready") {
            clearTimeout(timeout);
            resolve();
          }
        };
        sw.postMessage(
          {
            type: "REGISTER_STREAM",
            id: streamId,
            filename: safeName,
            size: options.size,
            mimeType: options.mimeType || "application/octet-stream",
          },
          [channel.port2],
        );
      });

      const iframe = document.createElement("iframe");
      iframe.hidden = true;
      iframe.src = `/__byzo_stream__/${encodeURIComponent(streamId)}`;
      document.body.appendChild(iframe);

      return {
        mode: "sw-stream",
        write: async (chunk) => {
          const copy = chunk.slice(0);
          channel.port1.postMessage({ type: "chunk", chunk: copy }, [copy]);
        },
        close: async () => {
          channel.port1.postMessage({ type: "end" });
          setTimeout(() => iframe.remove(), 4000);
        },
        abort: async () => {
          channel.port1.postMessage({ type: "abort" });
          iframe.remove();
        },
      };
    } catch {
      // Fall through to Blob download
    }
  }

  // 2. Universal Blob fallback
  const parts: ArrayBuffer[] = [];
  return {
    mode: "blob",
    write: async (chunk) => {
      parts.push(chunk.slice(0));
    },
    close: async () => {
      const blob = new Blob(parts, {
        type: options.mimeType || "application/octet-stream",
      });
      parts.length = 0;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = safeName;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      setTimeout(() => {
        anchor.remove();
        URL.revokeObjectURL(url);
      }, 2000);
    },
    abort: async () => {
      parts.length = 0;
    },
  };
}
