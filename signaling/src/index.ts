import http from "node:http";
import { randomBytes, randomInt } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  extractClientIp,
  hashNearbyKey,
  isPublicIpv4,
  normalizeIp,
} from "./ip.js";
import {
  ClientMessageSchema,
  type DeviceType,
  type PublicPeerInfo,
  type ServerMessage,
} from "./protocol.js";

const PORT = Number.parseInt(process.env.PORT ?? "8080", 10);
const HOST = process.env.HOST ?? "0.0.0.0";
const WS_PATH = (process.env.WS_PATH ?? "/ws").trim() || "/ws";
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

const MAX_PAYLOAD_BYTES = 256 * 1024;
const HEARTBEAT_INTERVAL_MS = 30_000;
const RATE_WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 6_000;
const MAX_CONNECTIONS_PER_IP = 40;

interface ClientSession {
  id: string;
  ws: WebSocket;
  ipHash: string;
  nearbyKeys: Set<string>;
  roomCode: string | null;
  displayName: string;
  avatarColor: string;
  deviceType: DeviceType;
  osName: string;
  browserName: string;
  initialized: boolean;
  alive: boolean;
  windowStart: number;
  windowCount: number;
}

const clients = new Map<string, ClientSession>();
const nearbyRooms = new Map<string, Set<string>>();
const manualRooms = new Map<string, Set<string>>();
const connectionsByIp = new Map<string, number>();

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function addToRoom(map: Map<string, Set<string>>, key: string, id: string): void {
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(id);
}

function removeFromRoom(map: Map<string, Set<string>>, key: string, id: string): void {
  const set = map.get(key);
  if (!set) return;
  set.delete(id);
  if (set.size === 0) {
    map.delete(key);
  }
}

function toPublicPeer(session: ClientSession, via: "nearby" | "room"): PublicPeerInfo {
  return {
    id: session.id,
    displayName: session.displayName,
    avatarColor: session.avatarColor,
    deviceType: session.deviceType,
    osName: session.osName,
    browserName: session.browserName,
    via,
  };
}

function getVisiblePeers(session: ClientSession): PublicPeerInfo[] {
  const result = new Map<string, PublicPeerInfo>();

  for (const key of session.nearbyKeys) {
    const nearbySet = nearbyRooms.get(key);
    if (!nearbySet) continue;
    for (const peerId of nearbySet) {
      if (peerId === session.id) continue;
      const peer = clients.get(peerId);
      if (peer && peer.initialized) {
        result.set(peerId, toPublicPeer(peer, "nearby"));
      }
    }
  }

  if (session.roomCode) {
    const roomSet = manualRooms.get(session.roomCode);
    if (roomSet) {
      for (const peerId of roomSet) {
        if (peerId === session.id) continue;
        const peer = clients.get(peerId);
        if (peer && peer.initialized) {
          result.set(peerId, toPublicPeer(peer, "room"));
        }
      }
    }
  }

  return Array.from(result.values());
}

function sharesNearby(a: ClientSession, b: ClientSession): boolean {
  for (const key of a.nearbyKeys) {
    if (b.nearbyKeys.has(key)) return true;
  }
  return false;
}

function sharesRoom(a: ClientSession, b: ClientSession): boolean {
  if (sharesNearby(a, b)) return true;
  if (a.roomCode && b.roomCode && a.roomCode === b.roomCode) return true;
  return false;
}

function attachPublicIpv4Key(session: ClientSession, publicIpv4: string): boolean {
  if (!isPublicIpv4(publicIpv4)) return false;
  const normalized = normalizeIp(publicIpv4);
  const key = `nearby:${hashNearbyKey(normalized)}`;
  if (session.nearbyKeys.has(key)) return false;
  session.nearbyKeys.add(key);
  addToRoom(nearbyRooms, key, session.id);
  return true;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const code = String(randomInt(100_000, 1_000_000));
    if (!manualRooms.has(code)) return code;
  }
  return String(randomInt(100_000, 1_000_000));
}

function notifyPeersOfJoin(session: ClientSession, scope: "all" | "room"): void {
  const notified = new Set<string>();

  if (session.roomCode) {
    const roomSet = manualRooms.get(session.roomCode);
    if (roomSet) {
      for (const peerId of roomSet) {
        if (peerId === session.id) continue;
        const peer = clients.get(peerId);
        if (peer && peer.initialized) {
          sendJson(peer.ws, {
            type: "peer-joined",
            peer: toPublicPeer(session, "room"),
          });
          notified.add(peerId);
        }
      }
    }
  }

  if (scope === "all") {
    for (const key of session.nearbyKeys) {
      const nearbySet = nearbyRooms.get(key);
      if (!nearbySet) continue;
      for (const peerId of nearbySet) {
        if (peerId === session.id || notified.has(peerId)) continue;
        const peer = clients.get(peerId);
        if (peer && peer.initialized) {
          sendJson(peer.ws, {
            type: "peer-joined",
            peer: toPublicPeer(session, "nearby"),
          });
          notified.add(peerId);
        }
      }
    }
  }
}

function notifyPeersOfUpdate(session: ClientSession): void {
  const notified = new Set<string>();

  if (session.roomCode) {
    const roomSet = manualRooms.get(session.roomCode);
    if (roomSet) {
      for (const peerId of roomSet) {
        if (peerId === session.id) continue;
        const peer = clients.get(peerId);
        if (peer && peer.initialized) {
          sendJson(peer.ws, {
            type: "peer-updated",
            peer: toPublicPeer(session, "room"),
          });
          notified.add(peerId);
        }
      }
    }
  }

  for (const key of session.nearbyKeys) {
    const nearbySet = nearbyRooms.get(key);
    if (!nearbySet) continue;
    for (const peerId of nearbySet) {
      if (peerId === session.id || notified.has(peerId)) continue;
      const peer = clients.get(peerId);
      if (peer && peer.initialized) {
        sendJson(peer.ws, {
          type: "peer-updated",
          peer: toPublicPeer(session, "nearby"),
        });
        notified.add(peerId);
      }
    }
  }
}

function leaveManualRoom(session: ClientSession): void {
  const oldCode = session.roomCode;
  if (!oldCode) return;

  const members = manualRooms.get(oldCode);
  removeFromRoom(manualRooms, oldCode, session.id);
  session.roomCode = null;

  if (members) {
    for (const peerId of members) {
      if (peerId === session.id) continue;
      const peer = clients.get(peerId);
      if (!peer || !peer.initialized) continue;
      if (sharesNearby(peer, session)) {
        sendJson(peer.ws, {
          type: "peer-updated",
          peer: toPublicPeer(session, "nearby"),
        });
      } else {
        sendJson(peer.ws, {
          type: "peer-left",
          peerId: session.id,
        });
      }
    }
  }
}

function cleanupSession(session: ClientSession): void {
  if (!clients.has(session.id)) return;

  const recipients = new Set<string>();
  for (const key of session.nearbyKeys) {
    const nearbySet = nearbyRooms.get(key);
    if (nearbySet) {
      for (const id of nearbySet) {
        if (id !== session.id) recipients.add(id);
      }
    }
    removeFromRoom(nearbyRooms, key, session.id);
  }
  if (session.roomCode) {
    const roomSet = manualRooms.get(session.roomCode);
    if (roomSet) {
      for (const id of roomSet) {
        if (id !== session.id) recipients.add(id);
      }
    }
    removeFromRoom(manualRooms, session.roomCode, session.id);
  }
  clients.delete(session.id);

  const count = connectionsByIp.get(session.ipHash) ?? 1;
  if (count <= 1) {
    connectionsByIp.delete(session.ipHash);
  } else {
    connectionsByIp.set(session.ipHash, count - 1);
  }

  for (const peerId of recipients) {
    const peer = clients.get(peerId);
    if (peer && peer.initialized) {
      sendJson(peer.ws, {
        type: "peer-left",
        peerId: session.id,
      });
    }
  }
}

function checkRateLimit(session: ClientSession): boolean {
  const now = Date.now();
  if (now - session.windowStart > RATE_WINDOW_MS) {
    session.windowStart = now;
    session.windowCount = 1;
    return true;
  }
  session.windowCount += 1;
  return session.windowCount <= MAX_MESSAGES_PER_WINDOW;
}

const server = http.createServer((req, res) => {
  const url = req.url?.split("?")[0] ?? "/";
  if (req.method === "GET" && (url === "/health" || url === "/")) {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(
      JSON.stringify({
        status: "ok",
        service: "byzo-share-signaling",
        uptimeSeconds: Math.floor(process.uptime()),
        activeConnections: clients.size,
      }),
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_PAYLOAD_BYTES,
});

server.on("upgrade", (req, socket, head) => {
  const pathname = (req.url ?? "/").split("?")[0] ?? "/";
  if (pathname !== WS_PATH && pathname !== "/") {
    socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    socket.destroy();
    return;
  }

  if (ALLOWED_ORIGINS.length > 0) {
    const origin = req.headers.origin;
    if (!origin || !ALLOWED_ORIGINS.includes(origin)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }
  }

  const clientIp = extractClientIp(req);
  const ipHash = hashNearbyKey(clientIp);
  const activeForIp = connectionsByIp.get(ipHash) ?? 0;
  if (activeForIp >= MAX_CONNECTIONS_PER_IP) {
    socket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n");
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit("connection", ws, req, ipHash);
  });
});

wss.on("connection", (ws: WebSocket, _req: http.IncomingMessage, ipHash: string) => {
  const id = randomBytes(12).toString("base64url");
  const primaryNearbyKey = `nearby:${ipHash}`;
  const session: ClientSession = {
    id,
    ws,
    ipHash,
    nearbyKeys: new Set([primaryNearbyKey]),
    roomCode: null,
    displayName: "Device",
    avatarColor: "#01cfbe",
    deviceType: "desktop",
    osName: "Unknown",
    browserName: "Browser",
    initialized: false,
    alive: true,
    windowStart: Date.now(),
    windowCount: 0,
  };

  clients.set(id, session);
  connectionsByIp.set(ipHash, (connectionsByIp.get(ipHash) ?? 0) + 1);
  addToRoom(nearbyRooms, primaryNearbyKey, id);

  ws.on("pong", () => {
    session.alive = true;
  });

  ws.on("message", (rawData) => {
    session.alive = true;

    if (!checkRateLimit(session)) {
      sendJson(ws, {
        type: "error",
        code: "RATE_LIMITED",
        message: "Too many signaling messages. Please slow down.",
      });
      return;
    }

    let json: unknown;
    try {
      const text = typeof rawData === "string" ? rawData : rawData.toString("utf8");
      json = JSON.parse(text);
    } catch {
      sendJson(ws, {
        type: "error",
        code: "INVALID_JSON",
        message: "Invalid message format.",
      });
      return;
    }

    const parsed = ClientMessageSchema.safeParse(json);
    if (!parsed.success) {
      sendJson(ws, {
        type: "error",
        code: "INVALID_MESSAGE",
        message: "Message failed schema validation.",
      });
      return;
    }

    const msg = parsed.data;

    if (msg.type === "ping") {
      sendJson(ws, { type: "pong" });
      return;
    }

    if (msg.type === "hello") {
      // Allow a reconnecting tab (same IP hash or closed prior socket) to cleanly replace its previous session
      if (msg.clientId && msg.clientId !== session.id) {
        const existing = clients.get(msg.clientId);
        const canReclaim =
          !existing ||
          existing.ws.readyState !== WebSocket.OPEN ||
          existing.ipHash === session.ipHash;
        if (canReclaim) {
          if (existing) {
            const oldWs = existing.ws;
            cleanupSession(existing);
            try {
              oldWs.terminate();
            } catch {
              // Ignore
            }
          }
          clients.delete(session.id);
          for (const key of session.nearbyKeys) {
            removeFromRoom(nearbyRooms, key, session.id);
          }
          session.id = msg.clientId;
          clients.set(session.id, session);
          for (const key of session.nearbyKeys) {
            addToRoom(nearbyRooms, key, session.id);
          }
        }
      }

      session.displayName = msg.displayName;
      session.avatarColor = msg.avatarColor;
      session.deviceType = msg.deviceType;
      session.osName = msg.osName;
      session.browserName = msg.browserName;
      session.initialized = true;

      if (msg.publicIpv4) {
        attachPublicIpv4Key(session, msg.publicIpv4);
      }

      if (msg.roomCode) {
        if (session.roomCode && session.roomCode !== msg.roomCode) {
          leaveManualRoom(session);
        }
        session.roomCode = msg.roomCode;
        addToRoom(manualRooms, msg.roomCode, session.id);
      }

      sendJson(ws, {
        type: "welcome",
        peerId: session.id,
        roomCode: session.roomCode,
        peers: getVisiblePeers(session),
      });

      notifyPeersOfJoin(session, "all");
      return;
    }

    if (!session.initialized) {
      sendJson(ws, {
        type: "error",
        code: "NOT_INITIALIZED",
        message: "Send hello before other commands.",
      });
      return;
    }

    if (msg.type === "update-network") {
      const added = attachPublicIpv4Key(session, msg.publicIpv4);
      if (added) {
        sendJson(ws, {
          type: "peers-sync",
          roomCode: session.roomCode,
          peers: getVisiblePeers(session),
        });
        notifyPeersOfJoin(session, "all");
      }
      return;
    }

    if (msg.type === "update-profile") {
      session.displayName = msg.displayName;
      session.avatarColor = msg.avatarColor;
      notifyPeersOfUpdate(session);
      return;
    }

    if (msg.type === "create-room") {
      leaveManualRoom(session);
      const code = generateRoomCode();
      session.roomCode = code;
      addToRoom(manualRooms, code, session.id);

      sendJson(ws, {
        type: "room-joined",
        roomCode: code,
        peers: getVisiblePeers(session),
      });
      return;
    }

    if (msg.type === "join-room") {
      if (session.roomCode !== msg.roomCode) {
        leaveManualRoom(session);
        session.roomCode = msg.roomCode;
        addToRoom(manualRooms, msg.roomCode, session.id);
        notifyPeersOfJoin(session, "room");
      }

      sendJson(ws, {
        type: "room-joined",
        roomCode: msg.roomCode,
        peers: getVisiblePeers(session),
      });
      return;
    }

    if (msg.type === "leave-room") {
      leaveManualRoom(session);
      sendJson(ws, {
        type: "room-left",
        peers: getVisiblePeers(session),
      });
      return;
    }

    if (msg.type === "signal") {
      const target = clients.get(msg.to);
      if (!target || !target.initialized || !sharesRoom(session, target)) {
        sendJson(ws, {
          type: "error",
          code: "PEER_UNAVAILABLE",
          message: "Target device is not reachable in your current room.",
        });
        return;
      }

      sendJson(target.ws, {
        type: "signal",
        from: session.id,
        payload: msg.payload,
      });
      return;
    }

    if (msg.type === "relay") {
      const target = clients.get(msg.to);
      if (!target || !target.initialized || !sharesRoom(session, target)) {
        sendJson(ws, {
          type: "error",
          code: "PEER_UNAVAILABLE",
          message: "Target device is not reachable in your current room.",
        });
        return;
      }

      // Stateless pass-through of end-to-end encrypted packets; zero server storage
      sendJson(target.ws, {
        type: "relay",
        from: session.id,
        payload: msg.payload,
      });
    }
  });

  ws.on("close", () => {
    cleanupSession(session);
  });

  ws.on("error", () => {
    cleanupSession(session);
  });
});

const heartbeatTimer = setInterval(() => {
  for (const session of clients.values()) {
    if (!session.alive) {
      session.ws.terminate();
      cleanupSession(session);
      continue;
    }
    session.alive = false;
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.ping();
    }
  }
}, HEARTBEAT_INTERVAL_MS);

function shutdown(): void {
  clearInterval(heartbeatTimer);
  wss.close(() => {
    server.close(() => {
      process.exit(0);
    });
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

server.listen(PORT, HOST, () => {
  console.log(
    `[byzo-share-signaling] Listening on http://${HOST}:${PORT} (ws path: ${WS_PATH})`,
  );
});
