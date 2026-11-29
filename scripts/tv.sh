#!/usr/bin/env bash
# Build the LG webOS TV app and, optionally, install it on a rooted TV.
#
#   QUEFY_SERVER=http://192.168.1.7:3000 scripts/tv.sh build
#   QUEFY_SERVER=http://192.168.1.7:3000 scripts/tv.sh install <tv-ip>
#
# build   writes tv/dist and the installable dist-tv/<id>_<version>_all.ipk
# install also installs and launches it on the TV, over SSH (root, key auth)
#         through Homebrew Channel's installer, which downloads the IPK from a
#         short-lived HTTP server on this machine. TV_SSH_KEY picks the key.
set -euo pipefail
cd "$(dirname "$0")/.."

cmd="${1:-build}"
tv="${2:-${TV_HOST:-}}"
: "${QUEFY_SERVER:?Set QUEFY_SERVER to the Quefy server the TV uses, e.g. http://192.168.1.7:3000}"

version="$(node -p "require('./package.json').version")"
app_id="$(node -p "require('./tv/public/appinfo.json').id")"

build() {
  QUEFY_SERVER="$QUEFY_SERVER" bunx vite build --config tv/vite.config.ts
  # The app version follows Quefy's.
  node -e "
    const f = 'tv/dist/appinfo.json', fs = require('fs')
    const info = JSON.parse(fs.readFileSync(f, 'utf8'))
    info.version = '$version'
    fs.writeFileSync(f, JSON.stringify(info, null, 2) + '\n')"
  mkdir -p dist-tv
  rm -f dist-tv/*.ipk
  npx -y -p @webos-tools/cli ares-package tv/dist -o dist-tv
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
  *) echo "usage: scripts/tv.sh build|install [tv-ip]" >&2; exit 1 ;;
esac
