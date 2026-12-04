# Deploying Byzo Share on Dokploy

Byzo Share (`share.byzo.cc`) consists of two stateless services plus an optional `coturn` relay for restrictive firewalls. There is no database and no file storage volume.

## 1. Services & Ports

| Service | Build Context / Dockerfile | Internal Port | Healthcheck |
| --- | --- | --- | --- |
| `web` (Next.js standalone) | `./Dockerfile` | `3000` | `GET /robots.txt` |
| `signaling` (Node + `ws`) | `./signaling/Dockerfile` | `8080` | `GET /health` |
| `coturn` (optional TURN relay) | `coturn/coturn:4.6-alpine` | `3478` (UDP/TCP), `5349` (TLS), `49152-49252/udp` | — |

## 2. Routing & WebSocket Path in Dokploy (Traefik)

You can expose the signaling server in either of two ways:

### Option A — Single Domain with `/ws` Path (Recommended)
- Route `https://share.byzo.cc` (path `/`) → `web:3000`
- Route `https://share.byzo.cc` (path `/ws`) → `signaling:8080`
- Set `NEXT_PUBLIC_SIGNALING_URL=wss://share.byzo.cc/ws`

### Option B — Dedicated Subdomain
- Route `https://share.byzo.cc` → `web:3000`
- Route `https://ws.share.byzo.cc` → `signaling:8080`
- Set `NEXT_PUBLIC_SIGNALING_URL=wss://ws.share.byzo.cc/ws`

> **Important for Nearby Discovery (`x-forwarded-for`)**: Traefik in Dokploy automatically forwards the real client public IP in `X-Forwarded-For` (and Cloudflare adds `CF-Connecting-IP`). The signaling server reads `cf-connecting-ip`, then `x-forwarded-for`, then `x-real-ip`, and hashes it with an ephemeral process salt so devices on the same Wi-Fi automatically see each other without storing raw IPs.

## 3. Required Environment Variables

### `web` Service (set as Build Arguments & Runtime Env in Dokploy)
Because `NEXT_PUBLIC_*` variables are baked into the client bundle at build time, make sure they are available during the Docker build step:
- `NEXT_PUBLIC_SITE_URL=https://share.byzo.cc`
- `NEXT_PUBLIC_SIGNALING_URL=wss://share.byzo.cc/ws`
- `NEXT_PUBLIC_STUN_URLS=stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302`
- `NEXT_PUBLIC_TURN_URLS=turn:turn.share.byzo.cc:3478` *(optional)*
- `NEXT_PUBLIC_TURN_USERNAME=<turn-user>` *(optional)*
- `NEXT_PUBLIC_TURN_CREDENTIAL=<turn-pass>` *(optional)*

### `signaling` Service
- `PORT=8080`
- `HOST=0.0.0.0`
- `WS_PATH=/ws`
- `ALLOWED_ORIGINS=https://share.byzo.cc`

## 4. Optional `coturn` Service (Firewall / Symmetric NAT Fallback)

1. Point an `A` record (DNS-only / unproxied if using Cloudflare) `turn.share.byzo.cc` to your VPS public IPv4.
2. Open firewall ports:
   - `3478/udp` and `3478/tcp` (STUN/TURN)
   - `5349/tcp` (TURNS if you attach TLS certs)
   - `49152-49252/udp` (TURN relay media range)
3. Start with the `turn` profile in Docker Compose (`docker compose --profile turn up -d`) or deploy `coturn` as a standalone compose service in Dokploy with `network_mode: host`.
4. Set `NEXT_PUBLIC_TURN_URLS`, `NEXT_PUBLIC_TURN_USERNAME`, and `NEXT_PUBLIC_TURN_CREDENTIAL` on the `web` build so peers behind symmetric NAT fall back cleanly (displayed as a **Relayed** badge in the UI).
