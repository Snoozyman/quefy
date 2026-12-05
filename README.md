# Quefy

[![CI](https://img.shields.io/github/actions/workflow/status/Snoozyman/quefy/ci.yml?logo=github)](https://github.com/Snoozyman/quefy/actions/workflows/ci.yml)
[![Docker](https://img.shields.io/github/actions/workflow/status/Snoozyman/quefy/docker-publish.yml?logo=docker)](https://github.com/Snoozyman/quefy/actions/workflows/docker-publish.yml)

<!--
[![License](https://img.shields.io/github/license/Snoozyman/quefy)](LICENSE)
![GitHub Tag](https://img.shields.io/github/v/tag/Snoozyman/quefy)
-->

Multi-user YouTube, Spotify, and SoundCloud audio streaming rooms. Host creates a room,
share the code — joiners queue songs, host's device plays the audio.

Built with [Nuxt](https://nuxt.com), [Nuxt UI](https://ui.nuxt.com),
[yt-dlp](https://github.com/yt-dlp/yt-dlp),
[HLS.js](https://github.com/video-dev/hls.js),
[Spotify Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk),
[SoundCloud API v2](https://developers.soundcloud.com).

## Quick Start

```bash
bun install
bun run dev
```

## Test

```bash
bun test
```

## Docker

```bash
docker pull snoozyman/quefy:latest
docker run -d -p 3000:3000 snoozyman/quefy:latest
```

Or build from source:

```bash
docker build -t quefy .
docker run -d -p 3000:3000 quefy
```

See [docs/docker.md](docs/docker.md) for complete Docker documentation including Docker Compose, volume mounts, and production deployment.

## Unraid

Available via Community Applications. Templates at [Snoozyman/unraid-templates](https://github.com/Snoozyman/unraid-templates).

## Environment

| Variable                        | Default                                      | Description                                                          |
| ------------------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| `PORT`                          | `3000`                                       | HTTP server port                                                     |
| `YT_DLP_PATH`                   | `yt-dlp`                                     | Path to yt-dlp binary                                                |
| `YT_DLP_COOKIES`                | `data/cookies.txt`                           | Path to Netscape cookies file (can also be uploaded via the room UI) |
| `DATA_DIR`                      | folder of `YT_DLP_COOKIES`, else `data/`     | Where rooms are saved (`rooms.json`) so they survive restarts        |
| `PUID` / `PGID`                 | `1000` / `1000`                              | Docker: user and group the app runs as (Unraid: `99` / `100`)        |
| `YT_DLP_AUTO_UPDATE`            | `true`                                       | Docker: update yt-dlp at container start                             |
| `SPOTIFY_CLIENT_ID`             | _(required for Spotify)_                     | Spotify App Client ID                                                |
| `SPOTIFY_CLIENT_SECRET`         | _(required for Spotify)_                     | Spotify App Client Secret                                            |
| `SPOTIFY_REDIRECT_URI`          | `http://127.0.0.1:3000/api/spotify/callback` | OAuth redirect URI (must match Spotify App config)                   |
| `SPOTIFY_MARKET`                | `US`                                         | Market code for Spotify search results (ISO 3166-1 alpha-2)          |
| `QUEFY_PUBLIC_URL`              | origin of `SPOTIFY_REDIRECT_URI`             | Address phones open Quefy at (used in the TV app's pairing QR code)  |

## Cookies (optional)

Some videos and SoundCloud tracks (age-restricted, member-only, private) require
authentication. Cookies are used by yt-dlp for both YouTube and SoundCloud requests.

### Option A: Upload via the room UI

Open a room as host, click the **Cookies** button in the header, then paste or upload
your `cookies.txt` file. Cookies are saved server-side and used immediately.

### Option B: File mount + env var

1. Install a browser extension like **Get cookies.txt LOCALLY** (Chrome/Firefox)
2. Log into YouTube in your browser
3. Export cookies while on `youtube.com` → save as `cookies.txt`
4. Place the file on the server, e.g. `/data/cookies.txt`
5. Set the env var:

```bash
YT_DLP_COOKIES=/data/cookies.txt
```

**Docker:**

```bash
docker run -v /path/on/host/cookies.txt:/data/cookies.txt:ro \
  -e YT_DLP_COOKIES=/data/cookies.txt \
  -p 3000:3000 snoozyman/quefy:latest
```

> [!NOTE]
> YouTube cookies expire periodically. If videos stop working, re-export and upload fresh cookies via the UI or restart the container.

## Spotify (optional)

Play Spotify tracks alongside YouTube in the same queue. Requires a **Spotify Premium** account.

### Setup

1. Create an app at [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Add `http://localhost:3000/api/spotify/callback` as a **Redirect URI** in the app settings
3. Copy the **Client ID** and **Client Secret**
4. Set the environment variables:

```bash
PORT=3000
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret
```

5. Restart the dev server and open a room
6. Click **Connect Spotify** in the room header and log in

### How it works

- **Search** uses the Spotify Web API (Client Credentials flow — no user auth needed)
- **Playback** uses the Web Playback SDK (Authorization Code flow — host must log in)
- The queue is hybrid: YouTube, Spotify, and SoundCloud songs play in sequence, the player switches automatically

### Limitations

- **Firefox not supported** — the Web Playback SDK does not work in Firefox. Use Chrome or Edge.
- Spotify songs play through the host's browser (similar to YouTube audio)
- Volume and seeking use the Web Playback SDK controls

## TV app (LG webOS, Samsung Tizen)

The `tv/` app plays a room on a TV: LG webOS (tested on webOS 22) and Samsung Tizen (2017 and later; untested on a real TV). Nobody signs in on the TV:

1. Open the app on the TV. It shows a QR code.
2. Scan it with the phone that hosts the room, pick the room and press **Play on TV**. The phone sends the room and its Spotify sign-in to the TV and becomes a remote.
3. Press **Play here** on the phone to take the music back.

The TV finds the server by itself: it searches its own subnet for a Quefy server on port 3000 or 80 and remembers it. If that finds nothing, or under **Change server** on the pairing screen, you can type an address instead, such as `192.168.1.7:3000` or a public `quefy.example.com` (tried over HTTPS first). 

### LG webOS

Build and install it on a rooted TV (Homebrew Channel, SSH as root):

```bash
bun run tv:install <tv-ip>   # or tv:build for the .ipk only
```

Each [release](https://github.com/Snoozyman/quefy/releases) has a ready-made `.ipk` to install with Homebrew Channel or `ares-install`; CI runs keep one as an artifact.

To skip the search, build in a server to try first: `QUEFY_SERVER=http://192.168.1.7:3000 bun run tv:install <tv-ip>`.

`TV_SSH_KEY` picks the SSH key (default `~/.ssh/lgtv`).

### Samsung Tizen

```bash
bun run tv:tizen   # dist-tv/Quefy-<version>-tizen.wgt
```

The same app, built for Tizen 3.0 and later (Chromium 47+): Vue 2.7 instead of Vue 3, ES5 with polyfills, and its own build tools in `tv/tizen`. The `.wgt` is unsigned, like releases and CI artifacts: Samsung TVs only install packages signed for them, so install it with a tool that signs it, such as [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) (formerly Jellyfin2Samsung) or Tizen Studio, with the TV in Developer Mode.

Not yet tried on a Samsung TV. If YouTube songs fail, the TV may lack Opus; the app then asks the server for AAC. Spotify needs the TV's DRM to accept Spotify's player, which is the most likely part not to work.

## Desktop player (Windows, macOS, Linux)

The `desktop/` app is the TV app in a window, so a computer can be a room's player. It pairs the same way: scan its QR code, or type the code it shows into **Play on a TV or computer** on your room's page. It still needs a Quefy server; it finds one on the network like the TV app does.

It runs on [castLabs' Electron](https://github.com/castlabs/electron-releases), which brings the Widevine DRM and AAC support Spotify's player needs.

Keys: **Space** plays and pauses, **→** skips, **Esc** goes back, and **F2** opens the room's page over the player for the host's full controls (search, queue, settings).

```bash
bun run desktop                      # build and start it
scripts/desktop.sh dist              # package it for this platform into dist-desktop/
scripts/desktop.sh dist --mac --x64  # extra arguments go to electron-builder
```

Each [release](https://github.com/Snoozyman/quefy/releases) has an AppImage, a macOS `.dmg` and a Windows installer. They aren't code-signed: on macOS, run `xattr -cr /Applications/Quefy.app` after copying the app; on Windows, choose **More info → Run anyway**.

Spotify only plays in builds signed through castLabs' free [EVS](https://github.com/castlabs/electron-releases/wiki/EVS) service (macOS and Windows; Linux needs none). The release workflow signs them when the `EVS_ACCOUNT_NAME` and `EVS_PASSWD` secrets are set, and fails without them; local and pull request builds skip it with a warning.

## Bug Reports

Found a bug? [Open an issue](https://github.com/Snoozyman/quefy/issues/new/choose) with the browser, platform, and steps to reproduce.
