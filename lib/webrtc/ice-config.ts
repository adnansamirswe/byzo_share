import type { ConnectionPath } from "@/store/use-share-store";

const DEFAULT_STUN_URLS = [
  "stun:stun.cloudflare.com:3478",
  "stun:stun.l.google.com:19302",
  "stun:stun1.l.google.com:19302",
];

export function hasTurnConfigured(): boolean {
  return parseUrlList(process.env.NEXT_PUBLIC_TURN_URLS).length > 0;
}

function parseUrlList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function getRtcConfiguration(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [];

  const stunUrls = parseUrlList(process.env.NEXT_PUBLIC_STUN_URLS);
  iceServers.push({
    urls: stunUrls.length > 0 ? stunUrls : DEFAULT_STUN_URLS,
  });

  const turnUrls = parseUrlList(process.env.NEXT_PUBLIC_TURN_URLS);
  const turnUsername = process.env.NEXT_PUBLIC_TURN_USERNAME?.trim();
  const turnCredential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL?.trim();

  if (turnUrls.length > 0) {
    iceServers.push({
      urls: turnUrls,
      ...(turnUsername ? { username: turnUsername } : {}),
      ...(turnCredential ? { credential: turnCredential } : {}),
    });
  }

  return {
    iceServers,
    iceCandidatePoolSize: 4,
  };
}

interface CandidatePairStat {
  type: string;
  state?: string;
  nominated?: boolean;
  localCandidateId?: string;
  remoteCandidateId?: string;
}

interface CandidateStat {
  type: string;
  id: string;
  candidateType?: string;
}

export async function inspectConnectionPath(
  pc: RTCPeerConnection,
): Promise<ConnectionPath> {
  try {
    const stats = await pc.getStats();
    let selectedPair: CandidatePairStat | null = null;
    const candidates = new Map<string, CandidateStat>();

    stats.forEach((report) => {
      const rec = report as unknown as CandidatePairStat & CandidateStat;
      if (rec.type === "local-candidate" || rec.type === "remote-candidate") {
        candidates.set(rec.id, rec);
      }
      if (
        rec.type === "candidate-pair" &&
        rec.state === "succeeded" &&
        (rec.nominated || !selectedPair)
      ) {
        selectedPair = rec;
      }
    });

    if (!selectedPair) return "unknown";
    const pair = selectedPair as CandidatePairStat;
    const local = pair.localCandidateId
      ? candidates.get(pair.localCandidateId)
      : undefined;
    const remote = pair.remoteCandidateId
      ? candidates.get(pair.remoteCandidateId)
      : undefined;

    if (
      local?.candidateType === "relay" ||
      remote?.candidateType === "relay"
    ) {
      return "relayed";
    }
    if (
      local?.candidateType === "host" &&
      remote?.candidateType === "host"
    ) {
      return "local";
    }
    if (local?.candidateType || remote?.candidateType) {
      return "direct";
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}
