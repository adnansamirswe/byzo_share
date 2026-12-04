# syntax=docker/dockerfile:1

FROM oven/bun:1-alpine AS builder
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install
COPY tsconfig.json ./
COPY src ./src
RUN bun run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0
ENV WS_PATH=/ws

RUN addgroup --system --gid 1001 signaling && adduser --system --uid 1001 signaling

COPY --from=builder --chown=signaling:signaling /app/package.json ./
COPY --from=builder --chown=signaling:signaling /app/node_modules ./node_modules
COPY --from=builder --chown=signaling:signaling /app/dist ./dist

USER signaling
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health >/dev/null 2>&1 || exit 1

CMD ["node", "dist/index.js"]
