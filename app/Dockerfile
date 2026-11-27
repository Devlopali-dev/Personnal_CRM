# ============================================================
# ERP formation éco-conception — image de production
# Multi-stage sur node:24-alpine (cohérent avec le compose).
# L'image sert les trois process de la stack : app (Next.js
# standalone), worker (tsx) et migrate (prisma) via override
# de commande dans docker-compose.
# ============================================================

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Prisma 7 : `prisma generate` (postinstall) exige prisma.config.ts + le schéma
COPY prisma.config.ts ./prisma.config.ts
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci

# ------------------------------------------------------------
# Build de l'application Next.js (standalone)
# ------------------------------------------------------------
FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ------------------------------------------------------------
# Runner — minimal, non-root
# ------------------------------------------------------------
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# Dépendances runtime uniquement (inclut tsx, prisma, dotenv)
COPY package.json package-lock.json ./
COPY prisma.config.ts ./prisma.config.ts
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci --omit=dev

# Sortie standalone : le serveur + ses node_modules tracés
COPY --from=builder /app/.next/standalone ./
# Assets statiques et public
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Sources nécessaires au worker (tsx) et aux migrations prisma
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/next.config.ts ./next.config.ts

RUN chown -R node:node /app
USER node
EXPOSE 3000

CMD ["node", "server.js"]
