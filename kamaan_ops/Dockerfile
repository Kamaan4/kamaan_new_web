# Production image: API + React build (server serves ../web/build — see server/src/index.ts)
FROM node:22-bookworm AS web-build
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
ENV CI=true
RUN npm run build

FROM node:22-bookworm AS server-build
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build

# Full Debian image: system Chromium for PDF rendering + @sparticuz/chromium fallback
FROM node:22-bookworm AS runner
WORKDIR /app/server
ENV NODE_ENV=production
# System Chromium is preferred by pdfChromium.ts (/usr/bin/chromium)
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation \
  && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
COPY server/package*.json ./
# Prisma 7 requires prisma.config.ts for migrate deploy / generate (was missing → deploy failures on Render, etc.)
COPY server/prisma.config.ts ./
COPY server/prisma ./prisma
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=server-build /app/server/dist ./dist
COPY --from=web-build /app/web/build /app/web/build
EXPOSE 4000
ENV PORT=4000
# DATABASE_URL, JWT_SECRET, etc. must be set at runtime
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
