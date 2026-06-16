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

# Full Debian image: @sparticuz/chromium + puppeteer-core need typical system libs
FROM node:22-bookworm AS runner
WORKDIR /app/server
ENV NODE_ENV=production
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
