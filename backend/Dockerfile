# Build context is the repository root (npm workspaces share one lockfile).
FROM node:26.15.1-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/prisma7.config.ts backend/
COPY backend/prisma backend/prisma
COPY frontend/package.json frontend/
RUN npm ci --workspace backend
COPY backend backend
RUN npm run build --workspace backend

FROM node:26.15.1-alpine
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules node_modules
COPY --from=builder /app/backend backend
WORKDIR /app/backend
USER node
CMD ["sh", "-c", "npx prisma7 migrate deploy && node dist/index.js"]
