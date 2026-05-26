# ─────────────────────────────────────────────────────────────
# DeployX — Multi-stage Dockerfile
#
# Stage 1 (builder): install deps + build Vite frontend
# Stage 2 (runner):  lean production image with only server files
# ─────────────────────────────────────────────────────────────

# ── Stage 1: Build ────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies first (layer cache-friendly)
COPY package*.json ./
RUN npm ci

# Copy source and build
COPY . .
RUN npm run build


# ── Stage 2: Production runner ────────────────────────────────
FROM node:20-alpine AS runner

# Security: run as non-root
RUN addgroup -S deployx && adduser -S deployx -G deployx

WORKDIR /app

# Copy package files and install PRODUCTION deps only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy built frontend bundle
COPY --from=builder /app/dist ./dist

# Copy server source files
COPY --from=builder /app/server ./server

# Switch to non-root user
USER deployx

# Expose API port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

CMD ["node", "server/index.js"]
