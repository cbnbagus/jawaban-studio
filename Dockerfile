# The online worker (Google Cloud Run). Built from the whole project folder because the
# worker uses the renderer's templates. Your .env and service-account.json are NOT copied in
# (see .dockerignore) — online settings come from worker/env.cloud.yaml at deploy time.
FROM node:22-bookworm-slim

# What Chrome needs to run on Linux (from Remotion's guide), plus fonts for emoji.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev \
      libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
      fonts-noto-color-emoji ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY renderer/package.json renderer/package-lock.json renderer/
RUN cd renderer && npm ci --no-audit --no-fund
COPY worker/package.json worker/package-lock.json worker/
RUN cd worker && npm ci --no-audit --no-fund

COPY renderer renderer
COPY worker worker

# Download Remotion's Chrome and bundle the video templates now, not at the first video.
RUN cd worker && npx tsx scripts/prebundle.ts

ENV NODE_ENV=production
WORKDIR /app/worker
CMD ["npx", "tsx", "src/index.ts"]
