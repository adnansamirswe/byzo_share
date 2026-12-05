import { getRtcConfiguration } from "./ice-config";

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPublicIpv4(ip: string): boolean {
  const match = IPV4_REGEX.exec(ip);
  if (!match) return false;
  const octets = match.slice(1).map((n) => Number.parseInt(n, 10));
  if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a !== undefined && a >= 224) return false;
  return true;
}

/**
 * Queries STUN briefly to discover this router's shared public IPv4 address.
 * This bridges dual-stack routers where one device connects to Cloudflare over
 * IPv6 (e.g. Android) while another connects over IPv4 (e.g. Linux Ethernet).
 */
export async function probePublicIpv4(timeoutMs = 2500): Promise<string | null> {
  if (typeof window === "undefined" || typeof RTCPeerConnection === "undefined") {
    return null;
  }

  return new Promise<string | null>((resolve) => {
    let settled = false;
    const pc = new RTCPeerConnection(getRtcConfiguration());

    const finish = (ip: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        pc.close();
      } catch {
        // Ignore cleanup errors
      }
      resolve(ip);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    pc.onicecandidate = (event) => {
      const candidateStr = event.candidate?.candidate;
      if (!candidateStr) return;
      // SDP candidate format: candidate:<foundation> <component> <protocol> <priority> <ip> <port> typ <type> ...
      if (!candidateStr.includes(" typ srflx")) return;
      const parts = candidateStr.split(/\s+/);
      const ip = parts[4];
      if (ip && isPublicIpv4(ip)) {
        finish(ip);
      }
    };

    try {
      pc.createDataChannel("probe");
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => finish(null));
    } catch {
      finish(null);
    }
  });
}
