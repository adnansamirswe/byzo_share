export type DeviceType = "mobile" | "tablet" | "desktop";

export interface DeviceIdentity {
  displayName: string;
  avatarColor: string;
  deviceType: DeviceType;
  osName: string;
  browserName: string;
}

const STORAGE_KEY = "byzo-share-identity-v1";

const ADJECTIVES = [
  "Swift",
  "Amber",
  "Cobalt",
  "Crisp",
  "Solar",
  "Nordic",
  "Velvet",
  "Signal",
  "Quiet",
  "Lumen",
  "Cedar",
  "Bright",
  "Silver",
  "Copper",
  "Tidal",
  "Boreal",
  "Clear",
  "Nimbus",
  "Alpine",
  "Brisk",
] as const;

const NOUNS = [
  "Otter",
  "Lynx",
  "Heron",
  "Finch",
  "Falcon",
  "Badger",
  "Marten",
  "Osprey",
  "Kestrel",
  "Puffin",
  "Fox",
  "Crane",
  "Wren",
  "Ibex",
  "Robin",
  "Seal",
  "Swift",
  "Plover",
  "Orca",
  "Stag",
] as const;

export const AVATAR_COLORS = [
  "#01cfbe",
  "#38bdf8",
  "#f59e0b",
  "#fb7185",
  "#2dd4bf",
  "#f97316",
  "#22d3ee",
  "#a3e635",
  "#e879f9",
  "#facc15",
] as const;

function pickRandom<T>(items: readonly T[]): T {
  const index = Math.floor(Math.random() * items.length);
  return items[index] ?? items[0];
}

export function generateRandomIdentityBase(): Pick<
  DeviceIdentity,
  "displayName" | "avatarColor"
> {
  return {
    displayName: `${pickRandom(ADJECTIVES)} ${pickRandom(NOUNS)}`,
    avatarColor: pickRandom(AVATAR_COLORS),
  };
}

export function detectDeviceEnvironment(): Pick<
  DeviceIdentity,
  "deviceType" | "osName" | "browserName"
> {
  if (typeof navigator === "undefined") {
    return { deviceType: "desktop", osName: "Desktop", browserName: "Browser" };
  }

  const ua = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  let osName = "Unknown OS";
  if (/iPhone|iPod/i.test(ua)) {
    osName = "iOS";
  } else if (/iPad/i.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1)) {
    osName = "iPadOS";
  } else if (/Android/i.test(ua)) {
    osName = "Android";
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    osName = "macOS";
  } else if (/Windows/i.test(ua)) {
    osName = "Windows";
  } else if (/CrOS/i.test(ua)) {
    osName = "ChromeOS";
  } else if (/Linux/i.test(ua)) {
    osName = "Linux";
  }

  let deviceType: DeviceType = "desktop";
  if (osName === "iPadOS" || /Tablet|iPad/i.test(ua)) {
    deviceType = "tablet";
  } else if (
    osName === "iOS" ||
    (/Android/i.test(ua) && /Mobile/i.test(ua)) ||
    /Mobi/i.test(ua)
  ) {
    deviceType = "mobile";
  }

  let browserName = "Browser";
  if (/Edg\//i.test(ua)) {
    browserName = "Edge";
  } else if (/OPR\//i.test(ua)) {
    browserName = "Opera";
  } else if (/Firefox\//i.test(ua)) {
    browserName = "Firefox";
  } else if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) {
    browserName = "Chrome";
  } else if (/Safari\//i.test(ua)) {
    browserName = "Safari";
  }

  return { deviceType, osName, browserName };
}

export function loadOrCreateIdentity(): DeviceIdentity {
  const env = detectDeviceEnvironment();
  if (typeof window === "undefined") {
    return {
      displayName: "Swift Otter",
      avatarColor: AVATAR_COLORS[0],
      ...env,
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        "displayName" in parsed &&
        "avatarColor" in parsed &&
        typeof (parsed as { displayName: unknown }).displayName === "string" &&
        typeof (parsed as { avatarColor: unknown }).avatarColor === "string"
      ) {
        const displayName = (parsed as { displayName: string }).displayName
          .trim()
          .slice(0, 36);
        const avatarColor = (parsed as { avatarColor: string }).avatarColor;
        if (displayName.length > 0 && /^#[0-9a-fA-F]{6}$/.test(avatarColor)) {
          return { displayName, avatarColor, ...env };
        }
      }
    }
  } catch {
    // Fall through to fresh identity
  }

  const fresh = generateRandomIdentityBase();
  const identity: DeviceIdentity = { ...fresh, ...env };
  saveIdentity(identity);
  return identity;
}

export function saveIdentity(
  identity: Pick<DeviceIdentity, "displayName" | "avatarColor">,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        displayName: identity.displayName.trim().slice(0, 36),
        avatarColor: identity.avatarColor,
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "DV";
  if (words.length === 1) return (words[0] ?? "DV").slice(0, 2).toUpperCase();
  return `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}`.toUpperCase();
}
