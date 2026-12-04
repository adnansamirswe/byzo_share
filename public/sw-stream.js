/* Self-hosted StreamSaver-style Service Worker for disk-streaming downloads */
const activeStreams = new Map();

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "REGISTER_STREAM") return;
  const port = event.ports && event.ports[0];
  if (!port || !data.id) return;

  const stream = new ReadableStream({
    start(controller) {
      port.onmessage = (msgEvent) => {
        const msg = msgEvent.data;
        if (!msg) return;
        if (msg.type === "chunk" && msg.chunk) {
          controller.enqueue(new Uint8Array(msg.chunk));
        } else if (msg.type === "end") {
          controller.close();
          activeStreams.delete(data.id);
        } else if (msg.type === "abort") {
          controller.error(new Error("Transfer aborted"));
          activeStreams.delete(data.id);
        }
      };
    },
    cancel() {
      port.postMessage({ type: "cancelled" });
      activeStreams.delete(data.id);
    },
  });

  activeStreams.set(data.id, {
    stream,
    filename: data.filename || "download",
    size: data.size || 0,
    mimeType: data.mimeType || "application/octet-stream",
  });

  if (data.ackPort) {
    data.ackPort.postMessage({ ok: true });
  } else {
    port.postMessage({ type: "ready" });
  }
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (!url.pathname.startsWith("/__byzo_stream__/")) return;

  const id = url.pathname.replace("/__byzo_stream__/", "");
  const entry = activeStreams.get(id);
  if (!entry) {
    event.respondWith(new Response("Stream expired", { status: 404 }));
    return;
  }

  const safeName = encodeURIComponent(entry.filename).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  const headers = new Headers({
    "Content-Type": entry.mimeType || "application/octet-stream",
    "Content-Disposition": `attachment; filename*=UTF-8''${safeName}`,
    "Cache-Control": "no-store",
  });

  if (entry.size > 0) {
    headers.set("Content-Length", String(entry.size));
  }

  event.respondWith(new Response(entry.stream, { headers }));
});
