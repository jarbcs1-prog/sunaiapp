# Sunai Hospital Inbound Concierge — Production Docker image
# Build: docker build -t sunai-hospital-concierge .
# Run:   docker run -p 3000:3000 --env-file .env sunai-hospital-concierge

FROM oven/bun:1.1-debian AS base
WORKDIR /app

# Install system dependencies for native modules and voice tooling
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    ffmpeg \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Copy dependency manifests
COPY package.json bun.lockb* ./

# Install production dependencies only
RUN bun install --frozen-lockfile --production 2>/dev/null || bun install --production

# Copy application source
COPY src ./src
COPY scripts ./scripts
COPY data ./data
COPY schemas ./schemas
COPY tsconfig.json ./

# Build the application
RUN bun run build

# Expose the Eve dev/runtime port
EXPOSE 3000

# Healthcheck for container orchestration (AWS ECS / Cloud Run / Kubernetes)
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD bun -e "import { createClient } from '@sunai/db/settings'; process.exit(0)" || exit 1

# Default command: start the Eve agent runtime
CMD ["bun", "run", "start"]
