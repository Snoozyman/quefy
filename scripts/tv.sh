#!/usr/bin/env bash
# Build the TV apps and, optionally, install the webOS one on a rooted LG TV.
#
#   scripts/tv.sh build
#   scripts/tv.sh install <tv-ip>
#   scripts/tv.sh tizen
#
# The app finds the Quefy server on the TV's network by itself. QUEFY_SERVER
# (e.g. http://192.168.1.7:3000) optionally builds in a server to try first.
#
# build   writes tv/dist and the installable dist-tv/<id>_<version>_all.ipk
# install also installs and launches it on the TV, over SSH (root, key auth)
#         through Homebrew Channel's installer, which downloads the IPK from a
#         short-lived HTTP server on this machine. TV_SSH_KEY picks the key.
# tizen   writes the Samsung app, dist-tv/Quefy-<version>-tizen.wgt. It is
#         unsigned: Samsung TVs install only packages signed for them, which
#         installers such as Apps2Samsung do (or Tizen Studio).
set -euo pipefail
cd "$(dirname "$0")/.."

cmd="${1:-build}"
tv="${2:-${TV_HOST:-}}"

version="$(node -p "require('./package.json').version")"
app_id="$(node -p "require('./tv/public/appinfo.json').id")"

build() {
  QUEFY_SERVER="${QUEFY_SERVER:-}" bunx vite build --config tv/vite.config.ts
  # The app version follows Quefy's.
  node -e "
    const f = 'tv/dist/appinfo.json', fs = require('fs')
    const info = JSON.parse(fs.readFileSync(f, 'utf8'))
    info.version = '$version'
    fs.writeFileSync(f, JSON.stringify(info, null, 2) + '\n')"
  mkdir -p dist-tv
  rm -f dist-tv/*.ipk
  npx -y -p @webos-tools/cli@3.2.6 ares-package tv/dist -o dist-tv
}

tizen() {
  local out="dist-tv/Quefy-$version-tizen.wgt"
  # Its own tools (Vue 2.7, ES5 output): see tv/tizen/vite.config.ts.
  (cd tv/tizen && bun install --frozen-lockfile &&
    ../../node_modules/.bin/tsc -p tsconfig.json &&
    QUEFY_SERVER="${QUEFY_SERVER:-}" npm_package_version="$version" \
      ./node_modules/.bin/vite build)
  # The webOS manifest and icons come along from tv/public.
  rm -f tv/tizen/dist/appinfo.json tv/tizen/dist/icon.png
  mv tv/tizen/dist/largeIcon.png tv/tizen/dist/icon.png
  sed "s/@VERSION@/$version/" tv/tizen/config.xml >tv/tizen/dist/config.xml
  mkdir -p dist-tv
  rm -f dist-tv/*.wgt
  (cd tv/tizen/dist && zip -q -r -X "../../../$out" .)
  echo "Built $out (unsigned)"
}

install() {
  [[ -n "$tv" ]] || { echo "usage: scripts/tv.sh install <tv-ip>" >&2; exit 1; }
  local ipk key ssh_opts host_ip port=8790 hash
  ipk="$(ls dist-tv/*.ipk)"
  key="${TV_SSH_KEY:-$HOME/.ssh/lgtv}"
  ssh_opts=(-o BatchMode=yes -o ConnectTimeout=5)
  [[ -f "$key" ]] && ssh_opts+=(-i "$key")
  host_ip="$(ip -4 route get "$tv" | grep -oP 'src \K[0-9.]+')"
  hash="$(sha256sum "$ipk" | cut -d' ' -f1)"

  python3 -I -m http.server "$port" --bind "$host_ip" --directory dist-tv >/dev/null 2>&1 &
  SERVER_PID=$!
  trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
  sleep 1

  echo "Installing $(basename "$ipk") on $tv…"
  ssh -tt "${ssh_opts[@]}" "root@$tv" "
    luna-send -n 1 luna://com.webos.service.applicationmanager/close '{\"id\":\"$app_id\"}' >/dev/null 2>&1
    timeout 120 luna-send -n 20 -f luna://org.webosbrew.hbchannel.service/install \
      '{\"ipkUrl\":\"http://$host_ip:$port/$(basename "$ipk")\",\"ipkHash\":\"$hash\",\"subscribe\":true}' |
      grep -E '\"(errorText|finished)\"'
    luna-send -n 1 luna://com.webos.service.applicationmanager/launch '{\"id\":\"$app_id\"}' >/dev/null
    exit" 2>/dev/null | tr -d '\r'
}

case "$cmd" in
  build) build ;;
  install) build && install ;;
  tizen) tizen ;;
  *) echo "usage: scripts/tv.sh build|install [tv-ip]|tizen" >&2; exit 1 ;;
esac
