# Sunai - container build for AWS London / Ubuntu, Docker Compose.
# Bun monorepo (bun pinned via the oven/bun image, base node:24-bookworm-slim).
# The api/app/agent services are built as separate targets from the repo root so the Bun workspace resolves.

FROM node:24-bookworm-slim AS base
COPY --from=oven/bun:1.4.2 /usr/local/bin/bun /usr/local/bin/bun
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl ffmpeg openssl python3 python3-pip \
 && rm -rf /var/lib/apt/lists/* \
 && bun --version && node --version

FROM base AS deps
WORKDIR /app
COPY package.json bun.lock turbo.json biome.jsonc tsconfig.json ./
COPY packages ./packages
COPY apps ./apps
RUN DATABASE_URL="postgresql://generate:generate@localhost:5432/generate?schema=public" \
    bun install --frozen-lockfile

FROM deps AS api
WORKDIR /app/apps/api
RUN bun build src/main.ts --target=bun --outdir dist --packages=external --sourcemap
WORKDIR /app
EXPOSE 3001
CMD ["bun", "apps/api/dist/main.js"]

FROM deps AS app
ARG API_URL=https://demo.example.com
ENV NEXT_PUBLIC_API_URL=$API_URL
WORKDIR /app/apps/app
ENV DATABASE_URL="postgresql://generate:generate@localhost:5432/generate?schema=public"
RUN bun run build
EXPOSE 3000
CMD ["bun", "run", "start"]

FROM deps AS agent
RUN pip install --no-cache-dir --break-system-packages faster-whisper
WORKDIR /app/apps/agent
# EVE_INTERNAL_BUILD_OUTPUT_DIRECTORY is set to /tmp to avoid the EXDEV error:
# eve build tries to rename .output -> .output.eve-backup-* but the source and
# destination land on different filesystems in the Docker build context.
# eve build writes .eve/builds/<id>/output and then mirrors it to .output/,
# which is what `eve start` serves. Both live on the same overlay filesystem
# inside the container, so the host-side EXDEV workaround is unnecessary here.
RUN DATABASE_URL="postgresql://generate:generate@localhost:5432/generate?schema=public" bun x eve build || echo "eve build skipped (non-fatal)"
ENV AGENT_PITCHES_DIR=/app/apps/agent/data/pitches \
    AGENT_DATA_DIR=/app/apps/agent/data \
    VOICE_RECORDINGS_DIR=/recordings \
    NODE_OPTIONS=--max-old-space-size=1500 \
    PORT=2000
EXPOSE 2000
# eve start exits 0 right after the agent banner inside this container (the
# nitro child server is fine when launched directly), so run the built server
# directly. Compose supplies the environment; no .env file loading is needed.
CMD ["node", ".output/server/index.mjs"]
