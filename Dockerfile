# ==========================================
# 1. Base Image
# ==========================================
FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl

# ==========================================
# 2. Dependencies
# ==========================================
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

# ==========================================
# 3. Builder
# ==========================================
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate
RUN npm run build

# ==========================================
# 4. Production Runner
# ==========================================
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# User non-root untuk keamanan server Ubuntu
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next

# Direktori persisten untuk uploads dan database
RUN mkdir -p /app/public/uploads /app/prisma/data && \
    chown -R nextjs:nodejs /app/public/uploads /app/prisma /app/.next

USER nextjs

EXPOSE 3000

# Jalankan migrasi schema, auto-seed jika DB kosong, dan start server
CMD ["sh", "-c", "npx prisma db push --skip-generate --accept-data-loss && node prisma/ensure-seed.js && npm run start"]
