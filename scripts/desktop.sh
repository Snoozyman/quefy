#!/usr/bin/env bash
# Build and run the desktop player (desktop/): the TV app in castLabs'
# Electron, so a computer can be a room's player.
#
#   scripts/desktop.sh build    writes desktop/dist (main process + TV app)
#   scripts/desktop.sh run      builds, then starts it; extra arguments go
#                               to Electron
#
# QUEFY_SERVER (e.g. http://192.168.1.7:3000) optionally builds in a server
# to try first, as for the TV apps.
set -euo pipefail
cd "$(dirname "$0")/.."

cmd="${1:-build}"
[[ $# -gt 0 ]] && shift

build() {
  (cd desktop && bun install --frozen-lockfile)
  node_modules/.bin/tsc -p desktop/tsconfig.json
  QUEFY_SERVER="${QUEFY_SERVER:-}" bunx vite build --config tv/vite.config.ts
  rm -rf desktop/dist
  bun build desktop/src/main.ts desktop/src/preload.ts \
    desktop/src/controls-preload.ts \
    --outdir desktop/dist --target node --format cjs --external electron
  cp -r tv/dist desktop/dist/app
  # TV-only files.
  rm -f desktop/dist/app/appinfo.json
}

case "$cmd" in
  build) build ;;
  run) build && desktop/node_modules/electron/dist/electron desktop "$@" ;;
  *) echo "usage: scripts/desktop.sh build|run [electron args]" >&2; exit 1 ;;
esac
