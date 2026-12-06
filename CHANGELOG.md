# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
## [0.3.1] - 2026-12-06

### Commits

- [`e5acdef`](https://github.com/Snoozyman/quefy/commit/e5acdefd5f2bfd45c3ec7b7fc9cac2c98bcf9ff5) feat: replace the Q letter icon with a drawn Q and play mark
- [`b49712c`](https://github.com/Snoozyman/quefy/commit/b49712c5440d3003e473116eaced46f5c29353df) Merge pull request #108 from Snoozyman/feat/new-icon
- [`347ce3c`](https://github.com/Snoozyman/quefy/commit/347ce3cc0c63896f0783678cfbe296285e6271b4) ci: attach only each runner's own package to the release
- [`f0aa8d6`](https://github.com/Snoozyman/quefy/commit/f0aa8d6ca667d76a612a8af9f2eb7a0c88dfe381) Merge pull request #109 from Snoozyman/fix/desktop-release-upload
- [`5a4a1e5`](https://github.com/Snoozyman/quefy/commit/5a4a1e5df3a9aa25c37f2a5409f174c82e6e45ee) ci: move the Node 20 actions to their Node 24 majors
- [`147b647`](https://github.com/Snoozyman/quefy/commit/147b647ad0d7703c9699553aaf74169d9472d4ae) Merge pull request #110 from Snoozyman/ci/node24-actions
## [0.3.0] - 2026-12-05

### Commits

- [`96074a9`](https://github.com/Snoozyman/quefy/commit/96074a9360b7325f2c24e4928877756afcb7995d) feat: let the TV app take keyboard and media keys
- [`880b6b3`](https://github.com/Snoozyman/quefy/commit/880b6b3baaeccde0ebf14af22ca57eb26866b69e) feat: add a desktop platform to the TV app
- [`06fa1e8`](https://github.com/Snoozyman/quefy/commit/06fa1e8e0f7174a370ec169be39e1f9d4ba6caa8) feat: name the device and its keys in the TV app's text
- [`24ef935`](https://github.com/Snoozyman/quefy/commit/24ef935e6cc8d56b5f9fa42857e4ca1e7822824d) feat: add an Electron desktop player built from the TV app
- [`050708a`](https://github.com/Snoozyman/quefy/commit/050708aa719874b5dd41352b1b9c9c1e254a9567) fix: name the desktop's play key in the TV app's start hint
- [`0887fdc`](https://github.com/Snoozyman/quefy/commit/0887fdc592bb711b1b7c1cdf1f788deb97f6328f) feat: show the server's room page over the desktop player on F2
- [`b6a8cc5`](https://github.com/Snoozyman/quefy/commit/b6a8cc59d98e686ccd62f94e8bf6c1e4875c21f6) feat: add a pairing code field to the room page
- [`17fc443`](https://github.com/Snoozyman/quefy/commit/17fc443fb20df4c8b6aad216ce82e2bb032d8cd1) ci: package the desktop player for Linux, macOS and Windows
- [`7e7ee00`](https://github.com/Snoozyman/quefy/commit/7e7ee00fabcd18341352a2f3161d0224c16b36c8) docs: describe the desktop player and its releases
- [`367fbd8`](https://github.com/Snoozyman/quefy/commit/367fbd844e14e96f09904dd1cd82e303a08e760e) ci: sign the desktop player's Mac app in pull requests too
- [`c944d4c`](https://github.com/Snoozyman/quefy/commit/c944d4c6459e4f1efda2810a0194905ce516620e) Merge pull request #107 from Snoozyman/feat/desktop-player
## [0.2.0] - 2026-11-29

### Commits

- [`58e1b85`](https://github.com/Snoozyman/quefy/commit/58e1b85fef340c50704e4061671be9bf60721d83) fix: show the Spotify song in OS media widgets, not the SDK frame
- [`e6734b1`](https://github.com/Snoozyman/quefy/commit/e6734b11c55432b7e35bf383a9fa810491358db4) feat: show loading state while a song's stream is being prepared
- [`b00ad4a`](https://github.com/Snoozyman/quefy/commit/b00ad4a162abcf20d13988346cd70d8907edcf31) fix: let OS media controls pause, play and skip Spotify songs
- [`0a63cc5`](https://github.com/Snoozyman/quefy/commit/0a63cc5212425a3740aec044a35fc11c5d23b930) fix: stop labelling cover art as PNG in media session metadata
- [`3a6dd7e`](https://github.com/Snoozyman/quefy/commit/3a6dd7e4ba385c09ef85e3e91a745697d46aff5b) fix: sync the media widget's length, position and seeking with Spotify
- [`9b28fb7`](https://github.com/Snoozyman/quefy/commit/9b28fb7f774941a57a2423312643d7d83c687d9a) refactor: move room playback out of the page into app/playback
- [`7bbcb15`](https://github.com/Snoozyman/quefy/commit/7bbcb15e3a7d82de351ea498e3892494ba3bf591) test: cover prefetch, Spotify start and room playback logic
- [`f429c36`](https://github.com/Snoozyman/quefy/commit/f429c36008e61c1371909b9b10e9a8f3cbe73545) feat: save rooms to disk so they survive restarts
- [`2339ae2`](https://github.com/Snoozyman/quefy/commit/2339ae2bfe362f2136567d29584bc0f29bcd81af) docs: describe the playback modules and saved rooms in AGENTS.md
- [`0884781`](https://github.com/Snoozyman/quefy/commit/08847816a32fe1c65c783b34e36b97e52a2aa04b) ci: run lint and the production build in CI
- [`3083f6c`](https://github.com/Snoozyman/quefy/commit/3083f6c9413f6e67074327ef14182d75087f57a5) feat: add a health endpoint and Docker HEALTHCHECK
- [`7e75954`](https://github.com/Snoozyman/quefy/commit/7e75954846d69fd4a0613e0c6f3e84b905615723) feat: update yt-dlp at container start and run as a non-root user
- [`1e49d70`](https://github.com/Snoozyman/quefy/commit/1e49d70207c0d85a61f2e816221f1aedd5a1ca74) chore: keep the healthcheck out of the request log
- [`c4f210a`](https://github.com/Snoozyman/quefy/commit/c4f210a36ec15d6a21caf93bd0c7867fbe0cdfb9) fix: renew an expired Spotify token instead of asking to reconnect
- [`2a7ff04`](https://github.com/Snoozyman/quefy/commit/2a7ff04a2060cfc6002dd4b21a4d7589e4f16251) fix: make the media anchor audible to Chrome and replace it without a gap
- [`8329162`](https://github.com/Snoozyman/quefy/commit/832916221d4f8ea936a7e538015672f4b1b8012c) fix: warm up Spotify so its first song is audible with the screen off
- [`7da97c1`](https://github.com/Snoozyman/quefy/commit/7da97c1364542fcbb052a3753980050fd4ed9089) fix: keep Chrome's network alive through the switch to a Spotify song
- [`d256b19`](https://github.com/Snoozyman/quefy/commit/d256b194b86607e23d035dfe46b4e5224160e96c) fix: answer CORS preflight requests for the API
- [`b4bb618`](https://github.com/Snoozyman/quefy/commit/b4bb61813e35f0d3dc2ad92338dd642d2d7a894a) feat: let a room choose which device plays its audio
- [`764543e`](https://github.com/Snoozyman/quefy/commit/764543e14aae6f5243ae1659b4980f0c15ac35ee) feat: pair a TV with a room from the host's phone
- [`dfad793`](https://github.com/Snoozyman/quefy/commit/dfad7932cfecf9d944f530cccec9001e5ac0cec5) feat: make the phone a remote while the room plays on a TV
- [`6471b46`](https://github.com/Snoozyman/quefy/commit/6471b46a81243c252bd484b5489af5e9ec56568f) feat: add the phone page that sends a room to a TV
- [`d12d893`](https://github.com/Snoozyman/quefy/commit/d12d8937e1cb137c942414c59d89dcdff070a7e8) feat: add a webOS TV app that plays a room sent from a phone
- [`d592e44`](https://github.com/Snoozyman/quefy/commit/d592e44b8bb636387f531e7cf9350f1a3575d16b) fix: let Spotify fetch its license in the TV's Chromium 87
- [`8cf3049`](https://github.com/Snoozyman/quefy/commit/8cf30491749ea2c1888a4202374d0eae2674d27c) docs: describe the TV app and room player
- [`eebb7cc`](https://github.com/Snoozyman/quefy/commit/eebb7ccec1beb050e813da341f32293d8345fce6) feat: let the TV app find the Quefy server on its network
- [`9c0be3a`](https://github.com/Snoozyman/quefy/commit/9c0be3ac8d35f1be0df5b55a338007f3efda83de) ci: build the TV app's .ipk and attach it to releases
- [`d2cb14a`](https://github.com/Snoozyman/quefy/commit/d2cb14afd73fae727f726d46981a5b8702cfd305) docs: point to the prebuilt TV app package
- [`e6825f8`](https://github.com/Snoozyman/quefy/commit/e6825f86fbb3b40a49e5bf0084d87b0c599d1f9d) feat: start playing when a song is added to an idle room
- [`705bbb0`](https://github.com/Snoozyman/quefy/commit/705bbb08136e85fa12705f9ffff403c4870b3e1b) fix: clear Spotify errors the player has recovered from
- [`cafd61a`](https://github.com/Snoozyman/quefy/commit/cafd61a83c5cf9b0af359e01493f204d089eeb2f) feat: let the TV remote's Back button stop playing on the TV
- [`f6a58f6`](https://github.com/Snoozyman/quefy/commit/f6a58f6787bc60d4c98f36b10b4e38f8e5e868de) fix: declare the TV app's network permission for webOS
- [`2dad748`](https://github.com/Snoozyman/quefy/commit/2dad74855f18cb4b9d12ab940906e1aafb410e30) feat: keep the TV's screensaver off while the room plays
- [`fe11135`](https://github.com/Snoozyman/quefy/commit/fe111358e33b5c742706bc57848529c8db910e32) fix: stop the old song when another device changes the song
- [`c11ce51`](https://github.com/Snoozyman/quefy/commit/c11ce51bb6baa6fcdd180a9658bb7771dd80a875) fix: start a new song from its start, not the old song's position
- [`69e676b`](https://github.com/Snoozyman/quefy/commit/69e676b8c39c45da104c5315b6f01a08825a6cf0) feat: let the TV app connect to a server address typed on the remote
- [`1d33e2d`](https://github.com/Snoozyman/quefy/commit/1d33e2d788bfc35f40810649631965d2efa8c5c1) docs: describe choosing the TV app's server
- [`68993a3`](https://github.com/Snoozyman/quefy/commit/68993a3643b745d4985f999f1efefdda093a3df7) refactor: put the TV app's platform APIs behind one interface
- [`0097f2d`](https://github.com/Snoozyman/quefy/commit/0097f2d577c2e5c437998573b5ed7c81b3688fd4) feat: let a player ask for AAC YouTube audio
- [`32f7d9a`](https://github.com/Snoozyman/quefy/commit/32f7d9a6b474d573bc9e19ee890647d5512401a3) refactor: keep the TV app within what Chromium 47 supports
- [`278df66`](https://github.com/Snoozyman/quefy/commit/278df66ec2dae95d5b33b68abfe5bcf309a45ec3) feat: ask for AAC audio on TVs that cannot play Opus
- [`d22a311`](https://github.com/Snoozyman/quefy/commit/d22a311996d917c921c8041a650770520b378d48) feat: build the TV app for Samsung Tizen TVs
- [`1f9b2df`](https://github.com/Snoozyman/quefy/commit/1f9b2dfc1524d11f3667674f376b2e2bc17df041) ci: build the Samsung .wgt and attach it to releases
- [`c59334d`](https://github.com/Snoozyman/quefy/commit/c59334d50fd0811c98a86d7e258e17b1979b1c33) docs: describe the Samsung TV app

## [0.1.2] - 2026-11-27

### Commits

- [`89db15f`](https://github.com/Snoozyman/quefy/commit/89db15ff12c2f3665b9be1ebee916f2849d3900f) chore: add missing prettier and eslint-config-prettier deps
- [`04173ab`](https://github.com/Snoozyman/quefy/commit/04173ab077bd62fedd6af0956922eb2addb6e6d6) refactor: rename Header component to AppHeader
- [`6199e32`](https://github.com/Snoozyman/quefy/commit/6199e3213ffaa071cf984f14b3c9d94586988e20) fix: resolve all eslint errors and warnings
- [`4a799b5`](https://github.com/Snoozyman/quefy/commit/4a799b552229295659e9ec908767c75d5811e94c) Merge pull request #87 from Snoozyman/chore/lint-deps
- [`4daecbc`](https://github.com/Snoozyman/quefy/commit/4daecbcb7e891c48533e3c49687d60bcdf81964c) fix: require a room host token to change server cookies
- [`277c892`](https://github.com/Snoozyman/quefy/commit/277c8922690d53ea50a5448236da11d23b258e6a) fix: remove unauthenticated debug audio endpoint
- [`89a9ddb`](https://github.com/Snoozyman/quefy/commit/89a9ddbbe45ab0f2d8578a62346ee02831dbdca0) fix: validate media URLs before passing them to yt-dlp
- [`581860f`](https://github.com/Snoozyman/quefy/commit/581860f00f653dcf3adb4ca603d894598ac0bf8a) fix: redact host tokens and OAuth secrets from request logs
- [`d3863cb`](https://github.com/Snoozyman/quefy/commit/d3863cbf91132260ad25c6fba9f3f995683e8fef) fix: verify Spotify OAuth state and pass tokens in URL fragment
- [`b1e71d1`](https://github.com/Snoozyman/quefy/commit/b1e71d1f7ee5a1ff165328c598bc0c73f1c1ae7c) fix: fetch cookies asynchronously so curl never blocks the server
- [`eecb873`](https://github.com/Snoozyman/quefy/commit/eecb873f12a96668adf6752206c3be0b6e7d148f) fix: only seed anonymous cookies for sites that have none
- [`3587ee4`](https://github.com/Snoozyman/quefy/commit/3587ee4f6a575aefd6d4603926a05422f49beaf0) Merge pull request #88 from Snoozyman/fix/security-hardening
- [`15dab87`](https://github.com/Snoozyman/quefy/commit/15dab876f54775210341fdca69bebb287c4fe018) fix: let room SSE reconnect instead of falling back to polling forever
- [`4ea7f3e`](https://github.com/Snoozyman/quefy/commit/4ea7f3e4ba2131e07771f5932327f85ca8f3f27b) fix: give a disconnected host 15s to reconnect before pausing
- [`be0216f`](https://github.com/Snoozyman/quefy/commit/be0216fad3eb2ba1ad658097526728aeb69fcb35) Merge pull request #89 from Snoozyman/fix/cookie-fetch-blocking
- [`191a309`](https://github.com/Snoozyman/quefy/commit/191a309384c2b7e7b759b40d0cb595a277bc0267) Merge pull request #90 from Snoozyman/fix/sse-reconnect
- [`2945d6e`](https://github.com/Snoozyman/quefy/commit/2945d6e303383b5aa7648c896c1888fc043ad863) refactor: route all room state changes through room.ts
- [`8dcd5fe`](https://github.com/Snoozyman/quefy/commit/8dcd5fecf991ae1cd972bfd727410b7710583a6b) fix: show room not found when the host deletes the room
- [`79d94bb`](https://github.com/Snoozyman/quefy/commit/79d94bb75bf71ac14453047e5935823b78be725f) refactor: merge the four audio refresh paths into one function
- [`175adba`](https://github.com/Snoozyman/quefy/commit/175adba6edd1478be04d45a72598d1fa12260891) chore: remove unused helpers, Result util and websocket flag
- [`b3f8a0d`](https://github.com/Snoozyman/quefy/commit/b3f8a0de95bfca806aac5674e2d8e3c2adf2de5f) docs: update AGENTS.md to match the current architecture
- [`351d489`](https://github.com/Snoozyman/quefy/commit/351d48937efc7d1fbec34aa307f0f88aff1dace2) Merge pull request #91 from Snoozyman/refactor/room-state
- [`068185d`](https://github.com/Snoozyman/quefy/commit/068185d5cae42de7a7becf475f6d369eab18f1bf) feat: refresh cookies automatically when yt-dlp is blocked
- [`a09c26a`](https://github.com/Snoozyman/quefy/commit/a09c26a0c5f8b41c395a5c4af8b5148dcc074e3c) fix: wait for stream URLs to activate before returning them
- [`5a21b05`](https://github.com/Snoozyman/quefy/commit/5a21b052e0fda8b590b4805e2729d918c137364b) feat: redesign the home, lobby and room list pages
- [`f926df9`](https://github.com/Snoozyman/quefy/commit/f926df90a6ec30ae0ba2e8fd6e2a1cf1b870dae7) feat: redesign the room page around a shared player card
- [`362f689`](https://github.com/Snoozyman/quefy/commit/362f689537229f9cfef81d622dfbe2679984411d) fix: keep Spotify playing when the SDK reports a false pause
- [`b9e3f20`](https://github.com/Snoozyman/quefy/commit/b9e3f20c55b1eddeb276a69db58f15dd14b6a83c) feat: prefetch the next song for gapless background playback
- [`bde7962`](https://github.com/Snoozyman/quefy/commit/bde79629e88338c872d9800ef41c6df7a8274969) Merge pull request #94 from Snoozyman/feat/room-ui
- [`cb00bb2`](https://github.com/Snoozyman/quefy/commit/cb00bb2de04744ad66b7355450eeb0db481837b0) Merge branch 'main' into refactor/audio-refresh
- [`60969af`](https://github.com/Snoozyman/quefy/commit/60969af2f457d64c772a25e69e06244043a2dd54) Merge branch 'main' into chore/cleanup-and-docs
- [`eca74f7`](https://github.com/Snoozyman/quefy/commit/eca74f7b3ac2f083574de14128af30c46fc5fe14) docs: list the new room UI and cookie refresh files in AGENTS.md
- [`0e22e9b`](https://github.com/Snoozyman/quefy/commit/0e22e9b9b6e06d5aa8529f82fc238d7b6a4953bb) Merge pull request #92 from Snoozyman/refactor/audio-refresh
- [`44d0b05`](https://github.com/Snoozyman/quefy/commit/44d0b0577065deb0783843173ceef562d6eeaa08) Merge pull request #93 from Snoozyman/chore/cleanup-and-docs

## [0.1.1] - 2026-07-18

### Commits

- [`0b6bd4d`](https://github.com/Snoozyman/quefy/commit/0b6bd4d3cf8946ba23f9a916bec7be1bb0e1fb2c) feat: add queue reorder server function and API endpoint
- [`2d6a84a`](https://github.com/Snoozyman/quefy/commit/2d6a84a00f4c30cd50fb3d29064e3b4e1bf87987) feat: add drag-and-drop queue reorder to SongQueue
- [`b0e6bf9`](https://github.com/Snoozyman/quefy/commit/b0e6bf96002ed22dfccb8264cdf42fe410cec959) Merge pull request #79 from Snoozyman/feat/drag-reorder-queue
- [`a4e38c3`](https://github.com/Snoozyman/quefy/commit/a4e38c378208c4e80503f37c6d2875ac04da9edd) fix: youtube player skipping whole queue on error
- [`91f9522`](https://github.com/Snoozyman/quefy/commit/91f9522ba45ea62cd6d6e3a517bd11905d12d1d8) feat: add duration display to search results and queue
- [`ec0648a`](https://github.com/Snoozyman/quefy/commit/ec0648a6e028313b3dfba2136fbcc0f7b955e821) Merge pull request #81 from Snoozyman/fix/youtube-player-skip-queue
- [`e1eef39`](https://github.com/Snoozyman/quefy/commit/e1eef3919a02094d31fbbe04d30ad7877282c9a9) feat: limit audio resolution retries to 5 with manual refresh
- [`5111a29`](https://github.com/Snoozyman/quefy/commit/5111a296240952a0a979475cffa3b18b314bbcee) Merge pull request #82 from Snoozyman/feat/audio-retry-limit
- [`5a66d99`](https://github.com/Snoozyman/quefy/commit/5a66d9948363bb9a526be4898d055255425211c4) feat: prepare lazy audio resolution for youtube songs
- [`7ee5c64`](https://github.com/Snoozyman/quefy/commit/7ee5c6447ffe4d4135094844a411ad69b0af31a3) feat: import queue from youtube playlist or queued json
- [`b07f8a4`](https://github.com/Snoozyman/quefy/commit/b07f8a4d511b4dfb10fcbecbe804473a0c1c3a03) Merge pull request #83 from Snoozyman/feat/import-queue
- [`f0416d2`](https://github.com/Snoozyman/quefy/commit/f0416d2fa7b61ce39a27a88637ac183a2bb6b923) fix: add retry limit to onAudioExpired
- [`a6d6e39`](https://github.com/Snoozyman/quefy/commit/a6d6e391d0e9638c69d8a8c1333d3c89f021a20b) Merge pull request #84 from Snoozyman/fix/audio-expired-retry
- [`80d8610`](https://github.com/Snoozyman/quefy/commit/80d8610c7964acf332cd53261c59be363da46c32) fix: stop clearing retry count on refresh success
- [`89ad447`](https://github.com/Snoozyman/quefy/commit/89ad44761fe2df8ad51dc023271c65721b9a23ed) Merge pull request #85 from Snoozyman/fix/retry-count-not-accumulating
- [`c18f0e7`](https://github.com/Snoozyman/quefy/commit/c18f0e772fc545d9a3935cd9d34fa4d799560288) fix: stop infinite audio retry loop
- [`0faccb3`](https://github.com/Snoozyman/quefy/commit/0faccb3962e3b2dec7fdc5d3bd2e60b8a9a68b13) Merge pull request #86 from Snoozyman/fix/audio-retry-final

## [0.1.0] - 2026-07-03

### About

Initial release of Quefy — a multi-user YouTube / Spotify / SoundCloud audio streaming room application. Built with Nuxt 4, Nuxt UI v4, Tailwind CSS v4, and Bun.

### Features

- Real-time multi-user rooms with SSE state sync
- YouTube playback via yt-dlp direct audio extraction
- Spotify playback via Web Playback SDK (Premium required)
- SoundCloud playback via HLS.js
- Song queue management with automatic transitions
- Cookie-based YouTube/SoundCloud authentication
- PWA support with iOS lock screen audio
