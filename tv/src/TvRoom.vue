<template>
  <main v-if="loading" class="center">
    <p class="muted">Loading room {{ roomId }}…</p>
  </main>
  <main v-else class="room">
    <section class="now">
      <img v-if="art" class="art" :src="art" alt="" />
      <div v-else class="art art-empty">♪</div>
      <div class="meta">
        <p class="eyebrow">{{ status }}</p>
        <h1 class="title">{{ current?.title ?? 'Nothing playing' }}</h1>
        <p class="subtitle">{{ subtitle }}</p>
        <div class="progress">
          <div class="bar" :style="{ width: `${progress}%` }" />
        </div>
        <div class="times">
          <span>{{ formatDurationMs(positionMs) || '0:00' }}</span>
          <span>{{ formatDurationMs(durationMs) }}</span>
        </div>
        <p class="hint">
          {{ words.playPauseKey }}: play / pause &nbsp;·&nbsp;
          {{ words.skipKey }}: skip &nbsp;·&nbsp; {{ words.backKey }}: stop here
          <template v-if="words.controlsKey">
            &nbsp;·&nbsp; {{ words.controlsKey }}: room controls
          </template>
        </p>
        <p v-if="confirmingStop" class="confirm">
          Press {{ words.backKey }} again to stop playing on this
          {{ words.device }}
        </p>
        <p v-if="error" class="error">{{ error }}</p>
      </div>
    </section>

    <aside class="side">
      <div class="join">
        <QrCode class="join-qr" :value="joinUrl" />
        <div>
          <p class="muted">Add songs</p>
          <p class="code">{{ roomId }}</p>
        </div>
      </div>
      <h2>Up next</h2>
      <ol v-if="roomState.queue.length" class="queue">
        <li v-for="song in roomState.queue.slice(0, 6)" :key="song.id">
          <img v-if="song.albumImageUrl" :src="song.albumImageUrl" alt="" />
          <div v-else class="thumb-empty" />
          <div>
            <p class="q-title">{{ song.title }}</p>
            <p class="muted">{{ songSubtitle(song) }}</p>
          </div>
        </li>
      </ol>
      <p v-else class="muted">The queue is empty.</p>
    </aside>

    <AudioPlayer
      ref="audioPlayerRef"
      :show="true"
      :current-song="roomState.currentSong"
      :is-playing="roomState.isPlaying"
      :loading="audioLoading"
      @ended="onAudioEnded"
      @error="onAudioError"
      @expired="onAudioExpired"
      @play-blocked="onPlayBlocked"
    />
  </main>
</template>

<script setup lang="ts">
import { formatDurationMs } from '#shared/utils/format'
import type {
  AudioPlayerHandle,
  PlaybackApi,
  PlayStateResponse
} from '~/playback/types'
import { createSpotifyStarter } from '~/playback/spotifyStart'
import { useRoomPlayback } from '~/playback/useRoomPlayback'
import AudioPlayer from '~/components/room/AudioPlayer.vue'
import { songSubtitle } from '~/utils/song'
import QrCode from './QrCode.vue'
import { isKey, KEYS, platform, words } from './platform'
import { currentServer } from './server'

const props = defineProps<{ roomId: string; publicUrl: string }>()
const emit = defineEmits<{ left: [reason: string] }>()

const { roomState, loading, notFound, error, isHost, hostData } = useRoomState(
  computed(() => props.roomId)
)
const spotifyAuth = useSpotifyAuth()
const spotifyPlayer = useSpotifyPlayer()
const deviceId = getDeviceId()
const audioPlayerRef = ref<AudioPlayerHandle>()

/** Only while the room is handed to this TV (unlike phones, never by default). */
const playsHere = computed(
  () => isHost.value && roomState.value.player?.id === deviceId
)

const current = computed(() => roomState.value.currentSong)
const joinUrl = computed(() => `${props.publicUrl}/app/room/${props.roomId}`)
const art = computed(() =>
  current.value?.source === 'spotify'
    ? (spotifyPlayer.currentTrack.value?.album.images[0]?.url ??
      current.value.albumImageUrl)
    : current.value?.albumImageUrl
)
const subtitle = computed(() => songSubtitle(current.value))
const positionMs = computed(() =>
  current.value?.source === 'spotify'
    ? spotifyPlayer.position.value
    : (audioPlayerRef.value?.state.currentTime.value ?? 0) * 1000
)
const durationMs = computed(() => {
  if (current.value?.source === 'spotify')
    return spotifyPlayer.duration.value || (current.value.durationMs ?? 0)
  const d = audioPlayerRef.value?.state.duration.value ?? 0
  return d > 0 ? d * 1000 : (current.value?.durationMs ?? 0)
})
const progress = computed(() =>
  durationMs.value > 0
    ? Math.min(100, (positionMs.value / durationMs.value) * 100)
    : 0
)
const status = computed(() => {
  if (!current.value)
    return roomState.value.queue.length
      ? `Press ${words.playPauseKey} to start`
      : `Room ${props.roomId}`
  if (audioLoading.value) return 'Loading…'
  return roomState.value.isPlaying ? 'Now playing' : 'Paused'
})

// --- Playback (as in the web app's room page) --------------------------------

const hostToken = () => hostData.value?.hostToken

// Tell the device which room it hosts (the desktop player's room page).
watch(
  () => (playsHere.value ? hostToken() : undefined),
  (token) =>
    platform.hostingRoom?.(
      token
        ? { server: currentServer(), roomId: props.roomId, hostToken: token }
        : null
    ),
  { immediate: true }
)

/**
 * Older TVs (e.g. Tizen 3) may not play YouTube's usual Opus in WebM: then
 * ask for AAC. A song queued with an Opus URL fails once here and is
 * re-fetched this way.
 */
const playsOpus = !!document
  .createElement('audio')
  .canPlayType('audio/webm; codecs="opus"')

const api: PlaybackApi = {
  togglePlay: () =>
    $fetch<PlayStateResponse>(`/api/room/${props.roomId}/play`, {
      method: 'POST',
      body: { hostToken: hostToken() }
    }),
  skip: () =>
    $fetch<PlayStateResponse>(`/api/room/${props.roomId}/skip`, {
      method: 'POST',
      body: { hostToken: hostToken() }
    }),
  refreshAudio: (source) =>
    $fetch<{ url: string; title: string; durationMs: number }>(
      `/api/room/${props.roomId}/audio/refresh`,
      {
        method: 'POST',
        body: { hostToken: hostToken(), ...source, aac: !playsOpus }
      }
    ),
  reportPosition: (position) =>
    $fetch<unknown>(`/api/room/${props.roomId}/position`, {
      method: 'POST',
      body: { hostToken: hostToken(), position }
    })
}

const spotifyStarter = createSpotifyStarter({
  player: spotifyPlayer,
  getAccessToken: () => spotifyAuth.getAccessToken(),
  refreshToken: () => spotifyAuth.refreshToken(),
  isRoomPlaying: () => roomState.value.isPlaying,
  currentTrackUri: () => roomState.value.currentSong?.trackUri,
  roomPosition: () => roomState.value.position,
  onError: (message) => {
    error.value = message
  }
})

const {
  audioLoading,
  togglePlay,
  skip,
  onAudioEnded,
  onAudioError,
  onAudioExpired,
  onPlayBlocked,
  onSpotifyReady,
  reportPosition
} = useRoomPlayback({
  roomState,
  isHost: playsHere,
  hasHostToken: () => !!hostToken(),
  error,
  audio: () => audioPlayerRef.value,
  spotify: spotifyPlayer,
  startSpotify: spotifyStarter.start,
  api,
  // A TV app may start audio on its own.
  userActivated: ref(true)
})

// Show the player's errors, and clear one here once the player has.
watch(
  () => spotifyPlayer.error.value,
  (val, old) => {
    if (val) error.value = val
    else if (old && error.value === old) error.value = ''
  }
)

async function initSpotify() {
  if (!spotifyAuth.hasSession.value || spotifyPlayer.isReady.value) return
  if (
    !spotifyAuth.isAuthenticated.value &&
    !(await spotifyAuth.refreshToken())
  ) {
    error.value =
      'The Spotify sign-in expired. Send the room from your phone again to renew it.'
    return
  }
  const token = spotifyAuth.getAccessToken()
  if (!token || !(await spotifyPlayer.init(token)) || !playsHere.value) return
  $fetch(`/api/room/${props.roomId}/spotify-ready`, {
    method: 'POST',
    body: { hostToken: hostToken(), deviceId }
  }).catch(() => {})
  onSpotifyReady()
}

// --- Leaving: the room was taken back, deleted or expired -------------------

watch(
  () => [loading.value, notFound.value, roomState.value.player?.id] as const,
  ([isLoading, gone, playerId]) => {
    if (isLoading) return
    if (gone) emit('left', 'The room has ended.')
    else if (!isHost.value)
      emit('left', `This ${words.device} is no longer the host of the room.`)
    else if (playerId !== deviceId)
      emit('left', 'The room is now playing on another device.')
  }
)
watch(loading, (isLoading) => {
  if (!isLoading) void initSpotify()
})

// --- Remote control ---------------------------------------------------------

const STOP_CONFIRM_MS = 3000
const confirmingStop = ref(false)
let confirmTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Back twice: hand the room back (any host browser plays again, e.g. the
 * phone that sent it) and return to pairing.
 */
function onBack() {
  if (!confirmingStop.value) {
    confirmingStop.value = true
    confirmTimer = setTimeout(
      () => (confirmingStop.value = false),
      STOP_CONFIRM_MS
    )
    return
  }
  clearTimeout(confirmTimer)
  confirmingStop.value = false
  $fetch(`/api/room/${props.roomId}/player`, {
    method: 'POST',
    body: { hostToken: hostToken() }
  }).catch(() => {})
  emit(
    'left',
    `Stopped playing on this ${words.device}. The room plays on your phone again.`
  )
}

function onKey(e: KeyboardEvent) {
  // Each key press may let Spotify's player start audio.
  spotifyPlayer.activate()
  if (isKey(e, KEYS.PLAY_PAUSE)) {
    e.preventDefault()
    void togglePlay()
  } else if (isKey(e, KEYS.SKIP)) {
    e.preventDefault()
    void skip()
  } else if (isKey(e, KEYS.BACK)) {
    e.preventDefault()
    onBack()
  }
}

let positionTimer: ReturnType<typeof setInterval> | undefined
let allowScreensaver = () => {}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  positionTimer = setInterval(reportPosition, 2000)
  allowScreensaver = platform.blockScreensaverWhile(
    () => playsHere.value && roomState.value.isPlaying
  )
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKey)
  clearInterval(positionTimer)
  clearTimeout(confirmTimer)
  allowScreensaver()
  platform.hostingRoom?.(null)
  audioPlayerRef.value?.pause()
  spotifyPlayer.destroy()
})
</script>
