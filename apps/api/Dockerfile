# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app

# 1. Install the API's dependencies, dev ones included (needed for Prisma generate & tsc).
# Every workspace package.json is copied because npm ci checks them against the shared lockfile;
# --workspace limits what actually gets installed to the API (and root) dependencies.
FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN npm ci --workspace=@url-shortener/api --include-workspace-root

# 2. Build Prisma client and compile TypeScript
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN npm run build --workspace=@url-shortener/api

# 3. Install production-only dependencies for smaller runtime images
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN npm ci --omit=dev --workspace=@url-shortener/api --include-workspace-root

# 4a. API runtime image
FROM base AS api
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 appuser
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
USER appuser
EXPOSE 3001
CMD ["node", "apps/api/dist/server.js"]

# 4b. Worker runtime image
FROM base AS worker
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 appuser
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
USER appuser
CMD ["node", "apps/api/dist/worker.js"]

# 4c. One-shot migration runner (runs `prisma migrate deploy`, then exits).
# Uses the deps stage's node_modules because the Prisma CLI is a dev dependency.
FROM base AS migrate
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 appuser
COPY --from=deps /app/node_modules ./node_modules
COPY apps/api/prisma ./apps/api/prisma
COPY apps/api/prisma7.config.ts ./apps/api/prisma7.config.ts
WORKDIR /app/apps/api
USER appuser
CMD ["/app/node_modules/.bin/prisma", "migrate", "deploy", "--config", "prisma7.config.ts"]
