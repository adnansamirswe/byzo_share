import { createHmac, randomBytes } from "node:crypto";
import type { IncomingMessage } from "node:http";

const EPHEMERAL_SALT = randomBytes(32);

function stripPortAndBrackets(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("[")) {
    const closeIdx = trimmed.indexOf("]");
    if (closeIdx > 1) return trimmed.slice(1, closeIdx);
  }
  const ipv4Port = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/;
  const match = ipv4Port.exec(trimmed);
  if (match && match[1]) return match[1];
  return trimmed;
}

export function normalizeIp(raw: string | undefined): string {
  if (!raw) return "unknown";
  let ip = stripPortAndBrackets(raw);
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  if (ip === "::1" || ip === "127.0.0.1" || ip === "0.0.0.0") {
    return "loopback";
  }
  return ip.toLowerCase();
}

export function extractClientIp(req: IncomingMessage): string {
  const cfIp = req.headers["cf-connecting-ip"];
  if (typeof cfIp === "string" && cfIp.trim().length > 0) {
    return normalizeIp(cfIp);
  }

  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    const first = forwarded.split(",")[0];
    if (first && first.trim().length > 0) {
      return normalizeIp(first);
    }
  } else if (Array.isArray(forwarded) && forwarded[0]) {
    const first = forwarded[0].split(",")[0];
    if (first && first.trim().length > 0) {
      return normalizeIp(first);
    }
  }

  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim().length > 0) {
    return normalizeIp(realIp);
  }

  return normalizeIp(req.socket.remoteAddress);
}

/**
 * Produces a process-local HMAC hash of the client IP so nearby grouping works
 * without retaining or exposing raw client IP addresses.
 */
export function hashNearbyKey(ip: string): string {
  return createHmac("sha256", EPHEMERAL_SALT).update(ip).digest("hex").slice(0, 24);
}
