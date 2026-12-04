import path from "node:path";
import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";

const PUBLIC_PORT = Number.parseInt(process.env.PORT ?? "3000", 10);
const PUBLIC_HOST = process.env.HOST ?? "0.0.0.0";
const WEB_PORT = Number.parseInt(process.env.INTERNAL_WEB_PORT ?? "3001", 10);
const SIGNALING_PORT = Number.parseInt(
  process.env.INTERNAL_SIGNALING_PORT ?? "8080",
  10,
);
const WS_PATH = (process.env.WS_PATH ?? "/ws").trim() || "/ws";
const WEB_ENTRY = process.env.WEB_ENTRY ?? "/app/server.js";
const SIGNALING_ENTRY =
  process.env.SIGNALING_ENTRY ?? "/app/signaling/dist/index.js";

let shuttingDown = false;

function spawnChild(name, command, args, env, cwd) {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `[entrypoint] ${name} exited unexpectedly (code=${code}, signal=${signal})`,
      );
      shutdown(code ?? 1);
    }
  });

  return child;
}

const webProcess = spawnChild(
  "web",
  process.execPath,
  [WEB_ENTRY],
  {
    PORT: String(WEB_PORT),
    HOSTNAME: "127.0.0.1",
  },
  path.dirname(WEB_ENTRY),
);

const signalingProcess = spawnChild(
  "signaling",
  process.execPath,
  [SIGNALING_ENTRY],
  {
    PORT: String(SIGNALING_PORT),
    HOST: "127.0.0.1",
    WS_PATH,
  },
  path.resolve(path.dirname(SIGNALING_ENTRY), ".."),
);

function buildForwardedHeaders(req) {
  const headers = { ...req.headers };
  const remoteIp = req.socket.remoteAddress ?? "";
  if (remoteIp && !headers["x-forwarded-for"]) {
    headers["x-forwarded-for"] = remoteIp;
  }
  return headers;
}

const proxyServer = http.createServer((req, res) => {
  const pathname = (req.url ?? "/").split("?")[0] ?? "/";

  const targetPort =
    pathname === "/ws-health" || pathname === "/health"
      ? SIGNALING_PORT
      : WEB_PORT;
  const targetPath =
    pathname === "/ws-health" ? "/health" : req.url ?? "/";

  const proxyReq = http.request(
    {
      hostname: "127.0.0.1",
      port: targetPort,
      path: targetPath,
      method: req.method,
      headers: buildForwardedHeaders(req),
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Service starting, please retry" }));
    } else {
      res.end();
    }
  });

  req.pipe(proxyReq);
});

proxyServer.on("upgrade", (req, clientSocket, head) => {
  const pathname = (req.url ?? "/").split("?")[0] ?? "/";
  if (pathname !== WS_PATH) {
    clientSocket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    clientSocket.destroy();
    return;
  }

  clientSocket.setTimeout(0);
  clientSocket.setNoDelay(true);
  clientSocket.setKeepAlive(true, 15_000);

  const upstream = net.connect(SIGNALING_PORT, "127.0.0.1", () => {
    upstream.setTimeout(0);
    upstream.setNoDelay(true);
    upstream.setKeepAlive(true, 15_000);
    const headers = buildForwardedHeaders(req);
    const lines = [`${req.method ?? "GET"} ${req.url ?? WS_PATH} HTTP/1.1`];
    for (const [key, value] of Object.entries(headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const v of value) lines.push(`${key}: ${v}`);
      } else {
        lines.push(`${key}: ${value}`);
      }
    }
    lines.push("", "");
    upstream.write(lines.join("\r\n"));
    if (head.length > 0) {
      upstream.write(head);
    }
    upstream.pipe(clientSocket);
    clientSocket.pipe(upstream);
  });

  const teardown = () => {
    if (!clientSocket.destroyed) clientSocket.destroy();
    if (!upstream.destroyed) upstream.destroy();
  };

  upstream.on("error", teardown);
  clientSocket.on("error", teardown);
  upstream.on("close", teardown);
  clientSocket.on("close", teardown);
});

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  proxyServer.close(() => {
    // Closed
  });
  webProcess.kill("SIGTERM");
  signalingProcess.kill("SIGTERM");

  setTimeout(() => {
    process.exit(exitCode);
  }, 500).unref();
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

proxyServer.listen(PUBLIC_PORT, PUBLIC_HOST, () => {
  console.log(
    `[byzo-share] Unified server listening on http://${PUBLIC_HOST}:${PUBLIC_PORT} (web->:${WEB_PORT}, ws ${WS_PATH}->:${SIGNALING_PORT})`,
  );
});
