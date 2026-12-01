#!/usr/bin/env bash
#
# Cryply bootstrap for panel hosting (Pterodactyl, Pelican, Visihost, ...).
# Starts the JS launcher, which installs, migrates, builds and runs the bot.
#
# Use whichever your panel accepts:
#   startup file:     index.js
#   startup command:  bash start.sh

set -uo pipefail
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "[cryply] Node.js is not installed in this container. Pick a Node.js 20+ image."
  exit 1
fi

exec node index.js
