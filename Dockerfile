# syntax=docker/dockerfile:1
# =============================================================================
# Byzo Share (share.byzo.cc) — Single-Container Production Dockerfile
# Runs both Next.js standalone (/) and WebSocket signaling (/ws) on port 3000.
# Ready for `docker run -p 3000:3000` or one-click Dokploy Application deploy.
# =============================================================================

FROM oven/bun:1-alpine AS web-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1-alpine AS web-builder
WORKDIR /app
COPY --from=web-deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_SITE_URL=https://share.byzo.cc
# Leave NEXT_PUBLIC_SIGNALING_URL blank to auto-connect to wss://<current-host>/ws
ARG NEXT_PUBLIC_SIGNALING_URL=
ARG NEXT_PUBLIC_STUN_URLS=stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302
ARG NEXT_PUBLIC_TURN_URLS=
ARG NEXT_PUBLIC_TURN_USERNAME=
ARG NEXT_PUBLIC_TURN_CREDENTIAL=

ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SIGNALING_URL=$NEXT_PUBLIC_SIGNALING_URL
ENV NEXT_PUBLIC_STUN_URLS=$NEXT_PUBLIC_STUN_URLS
ENV NEXT_PUBLIC_TURN_URLS=$NEXT_PUBLIC_TURN_URLS
ENV NEXT_PUBLIC_TURN_USERNAME=$NEXT_PUBLIC_TURN_USERNAME
ENV NEXT_PUBLIC_TURN_CREDENTIAL=$NEXT_PUBLIC_TURN_CREDENTIAL
ENV NEXT_TELEMETRY_DISABLED=1

RUN bun run build

FROM oven/bun:1-alpine AS signaling-builder
WORKDIR /signaling
COPY signaling/package.json signaling/bun.lock* ./
RUN bun install --frozen-lockfile || bun install
COPY signaling/tsconfig.json ./
COPY signaling/src ./src
RUN bun run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOST=0.0.0.0
ENV WS_PATH=/ws

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Next.js standalone app
COPY --from=web-builder --chown=nextjs:nodejs /app/public ./public
COPY --from=web-builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=web-builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Built signaling server
COPY --from=signaling-builder --chown=nextjs:nodejs /signaling/package.json ./signaling/package.json
COPY --from=signaling-builder --chown=nextjs:nodejs /signaling/node_modules ./signaling/node_modules
COPY --from=signaling-builder --chown=nextjs:nodejs /signaling/dist ./signaling/dist

# Unified HTTP + WebSocket entrypoint
COPY --chown=nextjs:nodejs docker/entrypoint.mjs ./entrypoint.mjs

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null 2>&1 || exit 1

CMD ["node", "/app/entrypoint.mjs"]
