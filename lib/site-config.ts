export const SITE_CONFIG = {
  name: "Byzo Share",
  domain: "share.byzo.cc",
  url: process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://share.byzo.cc",
  description:
    "Instant, open-source peer-to-peer file and image sharing directly between browsers over WebRTC. No signup, no uploads, no storage.",
  organization: {
    name: "byzo.cc",
    url: "https://byzo.cc",
  },
  developer: {
    name: "samir.byzo.cc",
    url: "https://samir.byzo.cc",
  },
  repoUrl: "https://github.com/adnansamirswe/byzo_share",
} as const;

export const SEO_NAV_LINKS = [
  { href: "/phone-to-pc-file-transfer", label: "Phone to PC" },
  { href: "/iphone-to-windows", label: "iPhone to Windows" },
  { href: "/android-to-mac", label: "Android to Mac" },
  { href: "/send-large-files-free", label: "Large Files" },
  { href: "/snapdrop-alternative", label: "Snapdrop Alternative" },
  { href: "/airdrop-for-windows", label: "AirDrop for Windows" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/faq", label: "FAQ" },
] as const;
