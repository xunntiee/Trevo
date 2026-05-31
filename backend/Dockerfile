# syntax=docker/dockerfile:1.6

# =========================================================================
# Stage 1: Build TypeScript → JavaScript
# =========================================================================
FROM node:22-alpine AS builder

WORKDIR /app

# Install build deps for native modules (postgres uses pg-native sometimes)
RUN apk add --no-cache --virtual .build-deps python3 make g++

COPY package*.json ./
RUN npm config set fetch-retries 5 \
  && npm config set fetch-retry-factor 2 \
  && npm config set fetch-retry-mintimeout 10000 \
  && npm config set fetch-retry-maxtimeout 120000 \
  && npm ci --no-audit --no-fund

COPY tsconfig.json ./
COPY drizzle.config.ts ./
COPY drizzle ./drizzle
COPY src ./src

RUN npm run build

# =========================================================================
# Stage 1b: Production dependencies only
# =========================================================================
FROM builder AS prod-deps

RUN npm prune --production

# =========================================================================
# Stage 2: Runtime — minimal image, non-root user
# =========================================================================
FROM node:22-alpine AS runtime

# Install curl for health check probes
RUN apk add --no-cache curl

WORKDIR /app

# node:22-alpine already provides a non-root `node` user (uid 1000).
# Prepare runtime-writable directories before dropping privileges.
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads

# Copy only what's needed at runtime.
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
COPY --from=builder --chown=node:node /app/drizzle.config.ts ./
COPY --from=builder --chown=node:node /app/package*.json ./

USER node

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

# Liveness probe — the /health endpoint also checks DB connectivity.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://localhost:${PORT}/health/live || exit 1

# Graceful shutdown: handle SIGTERM/SIGINT in index.ts; tini not strictly required.
CMD ["node", "dist/index.js"]
