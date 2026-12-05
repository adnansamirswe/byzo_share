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

/**
 * Expands a valid IPv6 address (with or without `::` compression) into 8
 * 4-hex-digit groups, returning its canonical `/64` network prefix so devices
 * behind the same IPv6 router (which each get a unique 128-bit SLAAC address)
 * automatically discover each other as nearby peers.
 */
export function normalizeIpv6Prefix64(ip: string): string {
  const withoutZone = ip.split("%")[0] ?? ip;
  const parts = withoutZone.split("::");
  if (parts.length > 2) return withoutZone.toLowerCase();

  const left = parts[0] ? parts[0].split(":").filter(Boolean) : [];
  const right =
    parts.length === 2 && parts[1] ? parts[1].split(":").filter(Boolean) : [];

  const missing = 8 - (left.length + right.length);
  if (missing < 0) return withoutZone.toLowerCase();

  const full =
    parts.length === 2
      ? [...left, ...Array<string>(missing).fill("0"), ...right]
      : left;

  if (full.length !== 8) return withoutZone.toLowerCase();

  const prefix = full
    .slice(0, 4)
    .map((group) => group.toLowerCase().padStart(4, "0"))
    .join(":");

  return `ipv6:${prefix}::/64`;
}

function isPrivateIpv4(ip: string): boolean {
  const octets = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
  return false;
}

export function normalizeIp(raw: string | undefined): string {
  if (!raw) return "unknown";
  let ip = stripPortAndBrackets(raw).toLowerCase();
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  if (ip === "::1" || ip === "127.0.0.1" || ip === "0.0.0.0") {
    return "loopback";
  }
  if (ip.includes(":")) {
    return normalizeIpv6Prefix64(ip);
  }
  if (isPrivateIpv4(ip)) {
    const octets = ip.split(".");
    return `lan:${octets[0]}.${octets[1]}.${octets[2]}.0/24`;
  }
  return `ipv4:${ip}`;
}

export function isPublicIpv4(ip: string): boolean {
  const octets = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (
    octets.length !== 4 ||
    octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)
  ) {
    return false;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a !== undefined && a >= 224) return false;
  return true;
}

export function extractClientIp(req: IncomingMessage): string {
  const cfIp = req.headers["cf-connecting-ip"];
  if (typeof cfIp === "string" && cfIp.trim().length > 0) {
    return normalizeIp(cfIp);
  }

  const trueClientIp = req.headers["true-client-ip"];
  if (typeof trueClientIp === "string" && trueClientIp.trim().length > 0) {
    return normalizeIp(trueClientIp);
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
 * Produces a process-local HMAC hash of the normalized network key so nearby
 * grouping works without retaining or exposing raw client IP addresses.
 */
export function hashNearbyKey(ip: string): string {
  return createHmac("sha256", EPHEMERAL_SALT).update(ip).digest("hex").slice(0, 24);
}
