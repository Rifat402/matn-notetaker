# syntax=docker/dockerfile:1.7
# Build context: the repository root (the backend depends on packages/contracts).

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY e2e/package.json e2e/
RUN npm ci --workspace @matn/contracts --workspace backend --include-workspace-root=false
COPY packages/contracts packages/contracts
COPY backend backend
RUN npm run build -w @matn/contracts && npm run build -w backend

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY e2e/package.json e2e/
RUN npm ci --omit=dev --workspace @matn/contracts --workspace backend --include-workspace-root=false \
  && npm cache clean --force

FROM node:24-bookworm-slim AS runtime
# Chromium prints the PDF exports; Amiri and Noto shape the Arabic text.
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-hosny-amiri fonts-noto-core tini \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=3000 \
    CHROMIUM_PATH=/usr/bin/chromium
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=build --chown=node:node /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build --chown=node:node /app/backend/package.json ./backend/package.json
COPY --from=build --chown=node:node /app/backend/dist ./backend/dist
COPY --from=build --chown=node:node /app/backend/drizzle ./backend/drizzle
# The Quran and hadith texts, loaded into the database by the release step.
COPY --from=build --chown=node:node /app/backend/data ./backend/data
USER node
WORKDIR /app/backend
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
# Migrations run as a release step before the API starts serving.
CMD ["sh", "-c", "node dist/src/database/migrate.js && exec node dist/src/main.js"]
