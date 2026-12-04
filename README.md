<p align="center">
  <a href="https://share.byzo.cc">
    <img src="./public/logo.png" alt="Byzo Share" width="260" />
  </a>
</p>

<h1 align="center">Byzo Share</h1>

<p align="center">
  No-signup, browser-to-browser peer-to-peer file, image, and clipboard sharing over WebRTC.
  <br />
  <a href="https://share.byzo.cc"><strong>Live App: https://share.byzo.cc</strong></a>
  &middot;
  <a href="https://share.byzo.cc/how-it-works">How It Works</a>
  &middot;
  <a href="https://share.byzo.cc/faq">FAQ</a>
  &middot;
  <a href="./DOKPLOY.md">Dokploy Guide</a>
</p>

---

**Byzo Share** (`share.byzo.cc`) streams files directly between browsers over DTLS-encrypted WebRTC `RTCDataChannel` connections. There is no database, no user accounts, and zero server-side file storage—a lightweight standalone WebSocket signaling server introduces devices and steps out of the way.

An open-source project by **[byzo.cc](https://byzo.cc)**, developed by **[samir.byzo.cc](https://samir.byzo.cc)**.

## Features

- **Instant Nearby Discovery** — Devices sharing a public IP (`CF-Connecting-IP` / `X-Forwarded-For` / `X-Real-IP`, hashed in memory with an ephemeral per-process salt) appear automatically around a live sonar radar.
- **Cross-Network Pairing** — Connect across Wi-Fi, cellular, or VPNs using a private 6-digit room code, QR code scan, or shareable `/?room=XXXXXX` link.
- **Direct Browser-to-Browser WebRTC Transfers** — 64KB chunked streaming over `RTCDataChannel` with `bufferedAmount` backpressure and polite/impolite glare-free negotiation.
- **Direct-to-Disk Streaming** — Receives files via the File System Access API (`showSaveFilePicker` / `showDirectoryPicker`) with a self-hosted Service Worker stream fallback (`/sw-stream.js`) and universal Blob fallback.
- **Real-Time Telemetry & Micro-Interactions** — Animated radial progress rings around peer avatars, spring-tweened `%` / `MB/s` / `ETA`, image thumbnail previews, accept/decline sheet, retry on failure, Direct vs. Relayed (`getStats()`) path badges, Screen Wake Lock during transfers, and haptic feedback on mobile.
- **P2P Text & Clipboard Sharing** — Beam links, snippets, or notes directly over the same encrypted DataChannel with one-tap paste and copy.
- **Static Server-Rendered SEO Guides** — Dedicated landing pages (`/phone-to-pc-file-transfer`, `/iphone-to-windows`, `/android-to-mac`, `/send-large-files-free`, `/snapdrop-alternative`, `/airdrop-for-windows`, `/how-it-works`, `/faq`) with `SoftwareApplication` & `FAQPage` JSON-LD, `sitemap.xml`, `robots.txt`, and dynamic Open Graph images.
- **Self-Host Ready** — Multi-stage Dockerfiles for both the Next.js (`output: "standalone"`) frontend and `/signaling` WebSocket server, plus `docker-compose.yml` with an optional `coturn` TURN relay profile.

## Tech Stack

- **Web App**: Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript, Tailwind CSS v4, Radix UI / shadcn primitives, Motion (`motion/react`), Zustand, Sonner, Lucide, `qrcode.react`, Zod
- **Signaling Server (`/signaling`)**: Node.js, `ws`, Zod (strict schema validation, per-connection rate limiting, heartbeat pruning)
- **Infrastructure**: Docker, Docker Compose, Dokploy / Traefik, optional `coturn`

## Project Structure

```text
.
├── app/                     # Next.js App Router pages, SEO routes, sitemap, robots, OG image
├── components/
│   ├── marketing/           # Animated P2P beam & SEO landing layout
│   ├── radar/               # Live sonar radar stage, orbiting peer bubbles, drag overlay
│   ├── room/                # 6-digit room code, QR code, and share link dialog
│   ├── transfers/           # Transfer dock, tweened telemetry, accept/decline sheet, text share
│   └── ui/                  # Themed Radix / shadcn primitives
├── lib/
│   ├── signaling-client/    # Reconnecting WebSocket signaling client
│   ├── webrtc/              # Lazy-loaded RTCPeerConnection manager, ICE/stats, disk writer, Wake Lock
│   ├── device-identity.ts   # Persistent localStorage random device name & avatar color
│   ├── seo-pages.ts         # Static SEO page definitions & metadata helpers
│   └── site-config.ts       # Site URLs and brand attribution
├── public/
│   └── sw-stream.js         # Self-hosted Service Worker stream download fallback
├── signaling/               # Standalone Node + ws signaling server & Dockerfile
├── store/                   # Zustand client state
├── Dockerfile               # Next.js standalone production Dockerfile
├── docker-compose.yml       # web + signaling + optional coturn profile
├── DOKPLOY.md               # Dokploy / Traefik WebSocket & TURN deployment guide
└── .env.example             # Documented environment variables
```

## Local Development

### Prerequisites

- [Bun](https://bun.sh) `1.3+` (or Node.js `22+`)

### 1. Start the Signaling Server (`:8080`)

```bash
cd signaling
bun install
bun run dev
```

### 2. Start the Next.js Web App (`:3000`)

In a second terminal from the repository root:

```bash
bun install
bun run dev
```

Open `http://localhost:3000` in two browser tabs (or on another device on the same LAN) to test live radar discovery, drag-and-drop file transfers, clipboard sharing, and 6-digit room codes.

## Environment Variables

See [`.env.example`](./.env.example) for the complete template:

| Variable | Service | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `web` (build-time) | Canonical site URL (e.g. `https://share.byzo.cc`) |
| `NEXT_PUBLIC_SIGNALING_URL` | `web` (build-time) | Public WebSocket endpoint (e.g. `wss://share.byzo.cc/ws`) |
| `NEXT_PUBLIC_STUN_URLS` | `web` (build-time) | Comma-separated STUN server URLs |
| `NEXT_PUBLIC_TURN_URLS` | `web` (build-time) | Optional comma-separated TURN server URLs |
| `NEXT_PUBLIC_TURN_USERNAME` | `web` (build-time) | Optional TURN username |
| `NEXT_PUBLIC_TURN_CREDENTIAL` | `web` (build-time) | Optional TURN credential |
| `PORT` / `HOST` / `WS_PATH` | `signaling` | Listen port (`8080`), bind host (`0.0.0.0`), WS path (`/ws`) |
| `ALLOWED_ORIGINS` | `signaling` | Comma-separated allowed browser `Origin` headers in production |

## Docker & Dokploy Deployment

The root [`Dockerfile`](./Dockerfile) runs **both** the Next.js standalone web app (`/`) and the WebSocket signaling server (`/ws`) inside a single container on port `3000`—zero extra reverse-proxy rules or env vars required.

### One-Click Dokploy Application

1. Create a new **Application** in Dokploy pointing to `https://github.com/adnansamirswe/byzo_share.git`.
2. Set **Build Type** to `Dockerfile` (default path `Dockerfile`, context `.`).
3. Attach your domain (`share.byzo.cc`) to container port **`3000`** with HTTPS enabled and click **Deploy**.
4. *(Optional)* Set `ALLOWED_ORIGINS=https://share.byzo.cc` in environment variables.

### Standard Docker / Docker Compose

```bash
# Single container
docker build -t byzo-share .
docker run -d --name byzo-share -p 3000:3000 --restart unless-stopped byzo-share
```

Or with Docker Compose (add `--profile turn` for the bundled `coturn` relay):

```bash
cp .env.example .env
docker compose up -d --build
```

For full Dokploy notes, separate signaling scaling (`signaling/Dockerfile`), and `coturn` firewall ports, see **[`DOKPLOY.md`](./DOKPLOY.md)**.

## Privacy & Security

- Files and P2P clipboard messages never touch the server—they travel strictly peer-to-peer over DTLS-encrypted WebRTC DataChannels.
- Nearby IP grouping uses an HMAC hash with an ephemeral per-process random salt; raw client IPs are never stored or sent to peers.
- All signaling commands and DataChannel control frames are validated against strict Zod schemas, with per-connection rate limits and room-scoped signal authorization.

## Credits

Open-source project by **[byzo.cc](https://byzo.cc)** &middot; Developed by **[samir.byzo.cc](https://samir.byzo.cc)** &middot; Live at **[share.byzo.cc](https://share.byzo.cc)**.
