import type { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/site-config";

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SeoStepItem {
  title: string;
  detail: string;
}

export interface SeoPageConfig {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  keywords: string[];
  eyebrow: string;
  headline: string;
  subheadline: string;
  sourceDevice: { label: string; sublabel: string; kind: "phone" | "laptop" | "globe" };
  targetDevice: { label: string; sublabel: string; kind: "phone" | "laptop" | "globe" };
  steps: SeoStepItem[];
  highlights: Array<{ label: string; value: string; note: string }>;
  faqs: SeoFaqItem[];
  relatedSlugs: string[];
}

export const SEO_PAGES: Record<string, SeoPageConfig> = {
  "phone-to-pc-file-transfer": {
    slug: "phone-to-pc-file-transfer",
    title: "Phone to PC File Transfer",
    metaTitle: "Phone to PC File Transfer Over Wi-Fi — Free, No Cable or App",
    description:
      "Transfer full-resolution photos, videos, and documents from your phone to PC over Wi-Fi directly in the browser. No USB cable, no app install, no signup.",
    keywords: [
      "phone to pc file transfer",
      "transfer files from phone to pc without cable",
      "send photos from phone to laptop over wifi",
      "wireless file transfer mobile to pc",
    ],
    eyebrow: "Cross-Device Transfer",
    headline: "Move files from phone to PC in seconds, right in your browser.",
    subheadline:
      "Open Byzo Share on your phone and computer. Both devices appear on the same radar automatically over Wi-Fi—or pair from anywhere with a 6-digit code.",
    sourceDevice: { label: "Your Phone", sublabel: "iOS / Android", kind: "phone" },
    targetDevice: { label: "Your PC", sublabel: "Windows / macOS / Linux", kind: "laptop" },
    steps: [
      {
        title: "Open share.byzo.cc on both screens",
        detail:
          "No app store download or account required. Your phone and computer get temporary local names immediately.",
      },
      {
        title: "Tap your PC on the radar or scan the QR",
        detail:
          "Devices on the same Wi-Fi discover each other automatically. On mobile data, tap Pair Code / QR to link with 6 digits.",
      },
      {
        title: "Stream directly to disk at local network speed",
        detail:
          "Accept on your PC and files flow browser-to-browser in 64KB encrypted chunks—never uploaded to any server.",
      },
    ],
    highlights: [
      {
        label: "Compression",
        value: "Zero",
        note: "Original HEIC, RAW, PNG, and 4K MP4 bytes stay untouched.",
      },
      {
        label: "Transport",
        value: "WebRTC P2P",
        note: "DTLS-encrypted direct channel over your local LAN when available.",
      },
      {
        label: "Storage",
        value: "None",
        note: "The signaling server only exchanges handshake metadata, never file bytes.",
      },
    ],
    faqs: [
      {
        question: "Do my phone and PC need to be on the same Wi-Fi network?",
        answer:
          "Being on the same Wi-Fi enables automatic nearby discovery and full local LAN speed. If they are on different networks (such as cellular and office Wi-Fi), use the 6-digit room code or QR scanner to connect.",
      },
      {
        question: "Are my photos compressed like messaging apps?",
        answer:
          "No. Byzo Share transfers the exact binary file your device selects without resizing or re-encoding.",
      },
      {
        question: "Does it work without installing anything on Windows or macOS?",
        answer:
          "Yes. Any modern browser—Chrome, Edge, Safari, or Firefox—supports WebRTC data channels natively.",
      },
    ],
    relatedSlugs: ["iphone-to-windows", "android-to-mac", "send-large-files-free"],
  },

  "iphone-to-windows": {
    slug: "iphone-to-windows",
    title: "iPhone to Windows File Transfer",
    metaTitle: "Transfer Photos & Files from iPhone to Windows PC Without iTunes",
    description:
      "Send original-quality photos, 4K videos, and files from iPhone Safari to Windows 11/10 over Wi-Fi. Free AirDrop alternative with no iTunes, iCloud, or cable.",
    keywords: [
      "iphone to windows file transfer",
      "transfer photos from iphone to windows without itunes",
      "send files from iphone to pc wirelessly",
      "airdrop iphone to windows",
    ],
    eyebrow: "iOS ↔ Windows",
    headline: "AirDrop-style transfer between iPhone and Windows.",
    subheadline:
      "Skip iTunes, Lightning cables, and emailing photos to yourself. Open share.byzo.cc in Safari on iPhone and Edge or Chrome on Windows to beam files directly.",
    sourceDevice: { label: "iPhone", sublabel: "Safari on iOS", kind: "phone" },
    targetDevice: { label: "Windows PC", sublabel: "Chrome / Edge / Firefox", kind: "laptop" },
    steps: [
      {
        title: "Open share.byzo.cc on Windows and iPhone",
        detail:
          "Connect both devices to the same Wi-Fi—or click Pair Code / QR on Windows and point your iPhone camera at the screen.",
      },
      {
        title: "Tap your Windows PC bubble on iPhone",
        detail:
          "Pick photos from your Photo Library, files from the Files app, or send a clipboard link with the text button.",
      },
      {
        title: "Save straight to a Windows folder",
        detail:
          "Chrome and Edge on Windows stream incoming files straight to disk via the File System Access API.",
      },
    ],
    highlights: [
      {
        label: "iOS Setup",
        value: "Safari Ready",
        note: "Works directly in mobile Safari with zero App Store installs.",
      },
      {
        label: "Windows Save",
        value: "Direct Disk",
        note: "Streams large videos straight to your chosen folder without RAM spikes.",
      },
      {
        label: "Privacy",
        value: "End-to-End",
        note: "Encrypted in transit with WebRTC DTLS; no cloud account required.",
      },
    ],
    faqs: [
      {
        question: "Why doesn't Apple AirDrop work with Windows?",
        answer:
          "Apple AirDrop uses proprietary Apple wireless protocols restricted to iOS, iPadOS, and macOS. Byzo Share uses open WebRTC standards built into both Safari on iPhone and browsers on Windows.",
      },
      {
        question: "Can I send 4K iPhone videos to Windows?",
        answer:
          "Yes. Files are sent in 64KB chunks with flow-control backpressure and streamed to disk on Windows so multi-gigabyte videos transfer reliably.",
      },
      {
        question: "Will my iPhone screen lock interrupt a transfer?",
        answer:
          "Byzo Share requests a browser Screen Wake Lock while a transfer is active so the screen stays awake until delivery completes.",
      },
    ],
    relatedSlugs: ["airdrop-for-windows", "phone-to-pc-file-transfer", "send-large-files-free"],
  },

  "android-to-mac": {
    slug: "android-to-mac",
    title: "Android to Mac File Transfer",
    metaTitle: "Transfer Files from Android to Mac Wirelessly — No USB, Free",
    description:
      "Move photos, videos, APKs, and documents from Android to MacBook or iMac over Wi-Fi in your browser. Faster and cleaner than Android File Transfer.",
    keywords: [
      "android to mac file transfer",
      "send files from android to macbook wirelessly",
      "android file transfer mac alternative",
      "transfer photos android to mac wifi",
    ],
    eyebrow: "Android ↔ macOS",
    headline: "Wireless Android to Mac file transfer that actually works.",
    subheadline:
      "No flaky MTP drivers, no Android File Transfer app, and no cloud upload wait. Open share.byzo.cc on Android and Mac and drop files straight across.",
    sourceDevice: { label: "Android Phone", sublabel: "Chrome / Firefox", kind: "phone" },
    targetDevice: { label: "MacBook / iMac", sublabel: "Safari / Chrome on macOS", kind: "laptop" },
    steps: [
      {
        title: "Launch on Android and Mac",
        detail:
          "Open share.byzo.cc on both browsers. If you share Wi-Fi, both devices appear on the live sonar stage right away.",
      },
      {
        title: "Drag files on Mac or tap on Android",
        detail:
          "Drop files from Finder directly onto your Android bubble, or tap your Mac bubble from Android to pick media.",
      },
      {
        title: "Copy links and clipboard text too",
        detail:
          "Tap the message icon on any peer bubble to send URLs, terminal commands, or notes directly to the other device.",
      },
    ],
    highlights: [
      {
        label: "USB Drivers",
        value: "Not Needed",
        note: "Bypass macOS MTP driver headaches completely over local Wi-Fi.",
      },
      {
        label: "Two-Way",
        value: "Bidirectional",
        note: "Send from Android to Mac or drag from Finder straight to Android.",
      },
      {
        label: "Clipboard",
        value: "Built-In",
        note: "Share text and URLs directly over the same encrypted P2P channel.",
      },
    ],
    faqs: [
      {
        question: "Does this replace Android File Transfer on macOS?",
        answer:
          "For everyday photos, videos, APKs, PDFs, and archives, yes—transfer happens wirelessly in the browser with no cable or macOS app installation.",
      },
      {
        question: "Can I drag files from macOS Finder onto my Android device?",
        answer:
          "Yes. Drag any file from Finder onto the browser window and drop it right onto your Android device's avatar bubble.",
      },
      {
        question: "What if my Mac is on Ethernet and my Android is on Wi-Fi?",
        answer:
          "As long as both share the same router/public IP, they discover each other automatically. If they are on isolated VLANs, pair with the 6-digit code.",
      },
    ],
    relatedSlugs: ["phone-to-pc-file-transfer", "snapdrop-alternative", "how-it-works"],
  },

  "send-large-files-free": {
    slug: "send-large-files-free",
    title: "Send Large Files Free",
    metaTitle: "Send Large Files Free Online — No Size Limit, No Signup",
    description:
      "Send multi-gigabyte videos, ZIP archives, and folders directly browser-to-browser with zero file size caps, no cloud upload wait, and no account required.",
    keywords: [
      "send large files free",
      "send large video files free no limit",
      "free large file transfer no signup",
      "p2p large file sharing browser",
    ],
    eyebrow: "Zero Upload Caps",
    headline: "Send multi-gigabyte files without waiting for cloud uploads.",
    subheadline:
      "Because files never touch a server, there are no 2GB paywalls or upload-then-download delays. Your receiver streams incoming bytes directly to disk in real time.",
    sourceDevice: { label: "Sender Browser", sublabel: "64KB Chunk Stream", kind: "laptop" },
    targetDevice: { label: "Receiver Disk", sublabel: "Direct Disk Sink", kind: "laptop" },
    steps: [
      {
        title: "Pair sender and receiver",
        detail:
          "Use automatic nearby radar on the same network or send a private 6-digit room link to anyone online.",
      },
      {
        title: "Drop any file size onto the target",
        detail:
          "The sender reads 64KB slices incrementally with RTCDataChannel bufferedAmount backpressure so memory stays low.",
      },
      {
        title: "Direct disk streaming with Wake Lock",
        detail:
          "The receiver writes chunks directly via File System Access API (or self-hosted Service Worker stream fallback) while keeping the screen awake.",
      },
    ],
    highlights: [
      {
        label: "Chunk Size",
        value: "64 KB",
        note: "Paced with bufferedAmount backpressure to saturate your link safely.",
      },
      {
        label: "Size Cap",
        value: "None",
        note: "Limited only by free disk space on the receiving device.",
      },
      {
        label: "Telemetry",
        value: "Live Speed",
        note: "Smoothed MB/s throughput, ETA, and Direct vs Relayed path badge.",
      },
    ],
    faqs: [
      {
        question: "Is there a maximum file size limit?",
        answer:
          "Byzo Share imposes no artificial file size cap. On desktop browsers supporting the File System Access API (Chrome, Edge) or our Service Worker stream fallback, files write incrementally to disk instead of sitting in RAM.",
      },
      {
        question: "Why does the connection badge say Direct vs Relayed?",
        answer:
          "Direct means WebRTC established a peer-to-peer path directly between both devices. Relayed means a restrictive firewall required a TURN relay—still end-to-end encrypted via DTLS.",
      },
      {
        question: "Can both tabs be closed during the transfer?",
        answer:
          "No. Because transfers are truly peer-to-peer with no cloud server storing your file, both browsers must stay open until the transfer reaches 100%.",
      },
    ],
    relatedSlugs: ["how-it-works", "phone-to-pc-file-transfer", "faq"],
  },

  "snapdrop-alternative": {
    slug: "snapdrop-alternative",
    title: "Modern Snapdrop Alternative",
    metaTitle: "Best Open-Source Snapdrop & PairDrop Alternative (Free P2P)",
    description:
      "Open-source Snapdrop and PairDrop alternative with dual-stack Wi-Fi discovery, 6-digit room codes, QR pairing, multi-device sending, and encrypted relay fallback.",
    keywords: [
      "snapdrop alternative",
      "pairdrop alternative",
      "localdrop alternative",
      "open source wifi file transfer",
    ],
    eyebrow: "Open-Source P2P",
    headline: "A fast, open-source Snapdrop alternative built for modern browsers.",
    subheadline:
      "Keep everything you loved about instant LAN radar discovery—plus 6-digit cross-network room codes, QR links, large-file disk streaming, and self-hostable Docker containers.",
    sourceDevice: { label: "Nearby Radar", sublabel: "Auto LAN Discovery", kind: "phone" },
    targetDevice: { label: "Remote Room", sublabel: "6-Digit Code / QR", kind: "globe" },
    steps: [
      {
        title: "Instant local radar by default",
        detail:
          "Devices sharing a public IP discover each other the moment the page opens—just like classic LAN transfer tools.",
      },
      {
        title: "Works across networks when Wi-Fi isn't shared",
        detail:
          "Generate a 6-digit room code, QR code, or clickable link to transfer between cellular, VPN, or remote teammates.",
      },
      {
        title: "Built to self-host on Docker & Dokploy",
        detail:
          "Open-source by byzo.cc with clean Dockerfiles for both the Next.js frontend and standalone Node WebSocket signaling server.",
      },
    ],
    highlights: [
      {
        label: "Cross-Network",
        value: "6-Digit Rooms",
        note: "Pair via code, QR scan, or URL even off the same Wi-Fi.",
      },
      {
        label: "Large Files",
        value: "Disk Stream",
        note: "File System Access API + self-hosted stream worker instead of RAM-only blobs.",
      },
      {
        label: "Open Source",
        value: "byzo.cc",
        note: "Transparent architecture ready for self-hosting with STUN/TURN.",
      },
    ],
    faqs: [
      {
        question: "How is Byzo Share different from classic Snapdrop?",
        answer:
          "Byzo Share adds cross-network 6-digit room codes with QR/share links, streaming disk writes for multi-gigabyte files, real-time Direct vs Relayed connection badges, Screen Wake Lock, and a clean standalone signaling server.",
      },
      {
        question: "Can I self-host Byzo Share on my own server?",
        answer:
          "Yes. The repository includes production Dockerfiles for both the Next.js app and the WebSocket signaling server, plus a docker-compose setup with optional coturn TURN relay.",
      },
      {
        question: "Does Byzo Share require an account or database?",
        answer:
          "No database, no accounts, and no file storage. Everything runs statelessly in memory for signaling and peer-to-peer in browsers for data.",
      },
    ],
    relatedSlugs: ["airdrop-for-windows", "how-it-works", "send-large-files-free"],
  },

  "airdrop-for-windows": {
    slug: "airdrop-for-windows",
    title: "AirDrop for Windows",
    metaTitle: "AirDrop for Windows 11 & 10 — Free Wireless File Sharing",
    description:
      "Get AirDrop-style nearby wireless file sharing on Windows 11 and Windows 10. Share files with iPhone, Android, Mac, and Linux directly in Chrome or Edge.",
    keywords: [
      "airdrop for windows",
      "airdrop for windows 11",
      "airdrop alternative for windows and iphone",
      "nearby share windows to iphone",
    ],
    eyebrow: "Windows Nearby Sharing",
    headline: "AirDrop-style wireless sharing on Windows, across every OS.",
    subheadline:
      "Drop files onto nearby iPhones, Android phones, Macs, or other Windows PCs straight from your browser—with zero proprietary apps or Bluetooth bottlenecks.",
    sourceDevice: { label: "Windows PC", sublabel: "Drag & Drop", kind: "laptop" },
    targetDevice: { label: "Any Device", sublabel: "iPhone / Android / Mac", kind: "phone" },
    steps: [
      {
        title: "Open share.byzo.cc on Windows",
        detail:
          "Works in Edge, Chrome, Brave, or Firefox on Windows 10 and 11 with zero background services to install.",
      },
      {
        title: "Drag files onto any nearby bubble",
        detail:
          "Drop single photos or batches of documents directly onto the target avatar on the radar.",
      },
      {
        title: "Track real-time speed and path",
        detail:
          "Watch the radial progress ring, MB/s speed, ETA, and Direct LAN indicator update smoothly as bytes land.",
      },
    ],
    highlights: [
      {
        label: "Compatibility",
        value: "Every OS",
        note: "Works between Windows, iPhone, iPad, Android, macOS, and Linux.",
      },
      {
        label: "Speed",
        value: "Wi-Fi LAN",
        note: "Far faster than Bluetooth—direct local WebRTC over your router.",
      },
      {
        label: "Footprint",
        value: "Zero Install",
        note: "No startup tray utilities or firewall installers required.",
      },
    ],
    faqs: [
      {
        question: "Is Byzo Share faster than Windows Bluetooth file transfer?",
        answer:
          "Yes, significantly. Bluetooth tops out at a few megabits per second, whereas WebRTC over local Wi-Fi uses your full local network bandwidth.",
      },
      {
        question: "Can I use it between two Windows laptops?",
        answer:
          "Yes. Open share.byzo.cc on both laptops, drag files from File Explorer onto the other laptop's bubble, and accept.",
      },
      {
        question: "Does it work on restricted corporate Wi-Fi with client isolation?",
        answer:
          "When AP isolation blocks direct LAN packets, configuring a TURN server allows WebRTC to connect seamlessly (shown as a Relayed badge).",
      },
    ],
    relatedSlugs: ["iphone-to-windows", "phone-to-pc-file-transfer", "snapdrop-alternative"],
  },

  "how-it-works": {
    slug: "how-it-works",
    title: "How Byzo Share Works",
    metaTitle: "How Browser-to-Browser WebRTC P2P File Sharing Works",
    description:
      "See how Byzo Share discovers nearby devices on Wi-Fi, negotiates DTLS-encrypted WebRTC DataChannels, and falls back to E2E-encrypted relay with zero server storage.",
    keywords: [
      "how webrtc file sharing works",
      "p2p browser file transfer architecture",
      "encrypted webrtc data channel file transfer",
    ],
    eyebrow: "Technical Architecture",
    headline: "How peer-to-peer browser file transfer actually works.",
    subheadline:
      "Transparent by design: a tiny stateless WebSocket server introduces browsers, then steps completely out of the way while encrypted WebRTC carries your files.",
    sourceDevice: { label: "WebRTC Peer A", sublabel: "DTLS 1.2+ Encrypted", kind: "laptop" },
    targetDevice: { label: "WebRTC Peer B", sublabel: "64KB Backpressure", kind: "phone" },
    steps: [
      {
        title: "1. Ephemeral Discovery & Signaling",
        detail:
          "The signaling server hashes your connection's public IP with an ephemeral per-process secret so devices on the same network find each other without logging raw IPs. Manual 6-digit codes create temporary rooms.",
      },
      {
        title: "2. ICE / STUN / TURN Handshake",
        detail:
          "Browsers exchange SDP offers, answers, and ICE candidates over WebSocket to punch through NAT directly. If a strict firewall blocks direct P2P, an optional TURN server relays encrypted packets.",
      },
      {
        title: "3. Chunked Streaming Over RTCDataChannel",
        detail:
          "Once accepted, files slice into 64KB ArrayBuffers with bufferedAmount backpressure. The receiver writes straight to disk via File System Access API or a self-hosted Service Worker stream.",
      },
    ],
    highlights: [
      {
        label: "Encryption",
        value: "Mandatory DTLS",
        note: "WebRTC enforces end-to-end DTLS encryption on every DataChannel.",
      },
      {
        label: "Server Visibility",
        value: "Zero Bytes",
        note: "File contents and P2P text messages never pass through the signaling server.",
      },
      {
        label: "Open Source",
        value: "byzo.cc",
        note: "Built by samir.byzo.cc for byzo.cc — inspect or self-host every line.",
      },
    ],
    faqs: [
      {
        question: "Does the signaling server ever see my files or clipboard text?",
        answer:
          "Never. Both files and clipboard text messages travel strictly over the peer-to-peer RTCDataChannel after the WebRTC handshake completes.",
      },
      {
        question: "Why does nearby discovery group by public IP?",
        answer:
          "Browsers cannot scan local LAN subnets for security reasons. Grouping by the hashed public IP seen at the edge lets devices behind the same Wi-Fi router discover each other automatically.",
      },
      {
        question: "What happens if a TURN relay is used?",
        answer:
          "Even when packets traverse a TURN server, WebRTC DTLS encrypts the payload between the two browsers so the relay only sees opaque ciphertext.",
      },
    ],
    relatedSlugs: ["faq", "send-large-files-free", "snapdrop-alternative"],
  },

  faq: {
    slug: "faq",
    title: "Frequently Asked Questions",
    metaTitle: "FAQ — Wi-Fi File Transfer, Privacy, Large Files & Troubleshooting",
    description:
      "Answers to common questions about Byzo Share: privacy, WebRTC encryption, Local Wi-Fi vs Via Internet transfers, multi-device sharing, and self-hosting.",
    keywords: [
      "byzo share faq",
      "is webrtc file transfer safe",
      "wifi file transfer troubleshooting",
      "p2p file sharing privacy",
    ],
    eyebrow: "Support & Clarity",
    headline: "Frequently asked questions about Byzo Share.",
    subheadline:
      "Everything you need to know about privacy, cross-network pairing, browser support, and troubleshooting local transfers.",
    sourceDevice: { label: "Browser A", sublabel: "No Account", kind: "phone" },
    targetDevice: { label: "Browser B", sublabel: "No Storage", kind: "laptop" },
    steps: [
      {
        title: "Zero Accounts & Zero Database",
        detail:
          "Your random device name (like Swift Otter) and beacon color are stored only in your own browser's localStorage.",
      },
      {
        title: "Direct Local or Cross-Network",
        detail:
          "Same Wi-Fi pairs automatically. Different networks, cellular connections, or VPNs pair effortlessly with a 6-digit code or QR scan.",
      },
      {
        title: "Open-Source & Self-Hostable",
        detail:
          "Maintained by byzo.cc and developed by samir.byzo.cc. Run your own instance with Docker Compose and optional coturn.",
      },
    ],
    highlights: [
      {
        label: "Cost",
        value: "Free & OSS",
        note: "No ads, no paywalls, no file-count limits.",
      },
      {
        label: "Data Retention",
        value: "0 Seconds",
        note: "Files go directly from sender browser to receiver disk.",
      },
      {
        label: "Browsers",
        value: "Modern Web",
        note: "Chrome, Safari, Firefox, Edge on desktop and mobile.",
      },
    ],
    faqs: [
      {
        question: "Why don't my two devices see each other automatically?",
        answer:
          "Automatic discovery matches devices sharing the same public IP (same Wi-Fi router). If one device is on cellular data, a VPN, or iCloud Private Relay, tap 'Pair Code / QR' and connect with the 6-digit code instead.",
      },
      {
        question: "Are transfers encrypted?",
        answer:
          "Yes. WebRTC DataChannels mandate DTLS encryption end-to-end between the sending and receiving browsers.",
      },
      {
        question: "Where are received files saved?",
        answer:
          "On desktop browsers supporting the File System Access API (Chrome/Edge), you choose the exact save location when clicking Accept. On Safari, Firefox, and mobile browsers, files stream to your browser's default Downloads folder.",
      },
      {
        question: "What does the Direct vs Relayed badge mean?",
        answer:
          "Direct means traffic flows straight between your devices without a relay. Relayed means a strict firewall or symmetric NAT required a TURN relay server—data remains end-to-end encrypted.",
      },
      {
        question: "Can I send plain text or links between devices?",
        answer:
          "Yes. Click the small message icon on any peer's avatar bubble to paste and beam text directly over WebRTC, then copy it in one tap on the receiving device.",
      },
      {
        question: "Who builds and maintains Byzo Share?",
        answer:
          "Byzo Share is an open-source project by byzo.cc, developed by samir.byzo.cc.",
      },
    ],
    relatedSlugs: ["how-it-works", "phone-to-pc-file-transfer", "snapdrop-alternative"],
  },
};

export function buildSeoMetadata(slug: keyof typeof SEO_PAGES): Metadata {
  const page = SEO_PAGES[slug];
  if (!page) {
    return { title: SITE_CONFIG.name };
  }

  return {
    title: page.metaTitle,
    description: page.description,
    keywords: page.keywords,
    alternates: {
      canonical: `/${page.slug}`,
    },
    openGraph: {
      type: "website",
      url: `${SITE_CONFIG.url}/${page.slug}`,
      title: `${page.metaTitle} | ${SITE_CONFIG.name}`,
      description: page.description,
      siteName: SITE_CONFIG.name,
    },
    twitter: {
      card: "summary_large_image",
      title: `${page.metaTitle} | ${SITE_CONFIG.name}`,
      description: page.description,
    },
  };
}
