#!/usr/bin/env bash
#
# Cryply bootstrap for panel hosting (Pterodactyl, Pelican, Visihost, ...).
#
# Point the server's Startup Command at:  bash start.sh
#
# It installs dependencies on first boot, generates the Prisma client, keeps the
# SQLite schema in sync, rebuilds when sources changed, registers the slash
# commands, then runs the bot in the foreground so the panel can supervise it.

set -uo pipefail
cd "$(dirname "$0")" || exit 1

log() { echo "[cryply] $*"; }

if ! command -v node >/dev/null 2>&1; then
  log "Node.js is not installed in this container. Pick a Node.js egg/image (20 or newer)."
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)
log "Node $(node -v) | npm $(npm -v 2>/dev/null || echo '?')"

if [ "$NODE_MAJOR" -lt 20 ]; then
  log "Cryply needs Node 20 or newer (discord.js 14 + Prisma 6). Change the image in Software/Startup."
  exit 1
fi

if [ ! -f package.json ]; then
  log "package.json not found in $(pwd) — upload the repository into the server root."
  exit 1
fi

if [ ! -f .env ]; then
  log ".env is missing. Copy .env.example to .env and fill in the required values."
  exit 1
fi

# Panels often set NODE_ENV=production, which skips devDependencies — but tsc
# and tsx live there, so install them explicitly.
if [ ! -d node_modules ]; then
  log "Installing dependencies (first run only, a few minutes)..."
  npm install --include=dev --no-audit --no-fund || { log "npm install failed"; exit 1; }
fi

if [ ! -d node_modules/.prisma/client ]; then
  log "Generating Prisma client..."
  npx prisma generate || { log "prisma generate failed"; exit 1; }
fi

log "Syncing database schema..."
npx prisma db push --skip-generate || {
  log "prisma db push failed — check DATABASE_URL in .env (use an absolute path, e.g. file:/home/container/cryply.db)"
  exit 1
}

NEEDS_BUILD=0
if [ ! -f dist/index.js ]; then
  NEEDS_BUILD=1
elif [ -n "$(find src -name '*.ts' -newer dist/index.js -print -quit 2>/dev/null)" ]; then
  NEEDS_BUILD=1
fi

if [ "$NEEDS_BUILD" -eq 1 ]; then
  log "Building TypeScript..."
  # tsc exits non-zero on type errors but still emits; only stop if dist is missing.
  npm run build || log "tsc reported type errors, continuing with the emitted output"
  if [ ! -f dist/index.js ]; then
    log "Build failed — dist/index.js was not produced."
    exit 1
  fi
fi

log "Registering slash commands..."
npm run deploy-commands || log "Command registration failed — the bot will still start (check DISCORD_TOKEN / DISCORD_CLIENT_ID)"

log "Starting Cryply..."
exec node dist/index.js
