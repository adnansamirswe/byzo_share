# Deploying Byzo Share (Docker & Dokploy)

Byzo Share (`share.byzo.cc`) ships with an all-in-one root [`Dockerfile`](./Dockerfile) that runs **both** the Next.js standalone web app (`/`) and the WebSocket signaling server (`/ws`) behind a single port (`3000`). No database, no volumes, and no extra reverse-proxy path rules are required.

---

## Option 1 — One-Click Dokploy Application (Recommended)

1. In Dokploy, create a new **Application** and connect `https://github.com/adnansamirswe/byzo_share.git` (`main` branch).
2. **Build Type**: select **Dockerfile** (Docker File Path: `Dockerfile`, Context Path: `.`).
3. **Domain**: add `share.byzo.cc` (or your own domain) pointing to container port **`3000`** with HTTPS enabled.
4. **Environment Variables** *(optional — works out of the box with zero env vars!)*:
   - `NEXT_PUBLIC_SITE_URL=https://share.byzo.cc`
   - `ALLOWED_ORIGINS=https://share.byzo.cc` *(recommended in production to restrict WebSocket origins)*
   - Leave `NEXT_PUBLIC_SIGNALING_URL` blank — the browser automatically connects to `wss://<your-domain>/ws` on the same container.
5. Click **Deploy**.

Healthcheck endpoint: `GET /health` (returns `200 OK` JSON from the signaling server).

---

## Option 2 — Standard Docker Run / Docker Compose

Build and run directly with Docker:

```bash
docker build -t byzo-share .
docker run -d --name byzo-share -p 3000:3000 --restart unless-stopped byzo-share
```

Or with Docker Compose:

```bash
cp .env.example .env
docker compose up -d --build
```

Open `http://localhost:3000` — both the UI and `/ws` signaling run on port `3000`.

---

## Option 3 — Separate Signaling Container (Advanced)

If you want to scale the signaling server independently, deploy [`signaling/Dockerfile`](./signaling/Dockerfile) on port `8080`, route `/ws` (or `ws.share.byzo.cc`) to it, and set `NEXT_PUBLIC_SIGNALING_URL=wss://ws.share.byzo.cc/ws` on the web build.

> **Nearby Discovery (`X-Forwarded-For`)**: Dokploy's Traefik proxy and Cloudflare automatically forward the client's public IP via `CF-Connecting-IP` / `X-Forwarded-For`. The unified entrypoint preserves those headers when forwarding `/ws` to the signaling server, which hashes them with an ephemeral process salt so devices on the same Wi-Fi discover each other automatically without storing raw IPs.

---

## Optional `coturn` Service (Firewall / Symmetric NAT Fallback)

1. Point an unproxied `A` record `turn.share.byzo.cc` to your VPS public IPv4.
2. Open firewall ports `3478/udp`, `3478/tcp`, `5349/tcp`, and `49152-49252/udp`.
3. Start with `docker compose --profile turn up -d` (after filling `TURN_*` in `.env`).
4. Set `NEXT_PUBLIC_TURN_URLS`, `NEXT_PUBLIC_TURN_USERNAME`, and `NEXT_PUBLIC_TURN_CREDENTIAL` as build arguments on the web build so peers behind symmetric NAT fall back cleanly (shown as a **Relayed** badge in the UI).
