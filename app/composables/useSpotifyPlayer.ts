import { useSpotifyAuth } from './useSpotifyAuth'
import { errorMessage } from '#shared/utils/error'

interface SpotifyPlayerInstance {
  play: () => Promise<void>
  pause: () => Promise<void>
  resume: () => Promise<void>
  seek: (positionMs: number) => Promise<void>
  setVolume: (volume: number) => Promise<void>
  getVolume: () => Promise<number>
  nextTrack: () => Promise<void>
  previousTrack: () => Promise<void>
  getCurrentState: () => Promise<SpotifyPlaybackState | null>
  disconnect: () => void
  connect: () => Promise<boolean>
  /** Must run inside a user gesture so later SDK playback isn't autoplay-blocked. */
  activateElement: () => Promise<void>
  // The SDK passes a different payload per event; callers narrow it.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on: (event: string, cb: (...args: any[]) => void) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  addListener: (event: string, cb: (...args: any[]) => void) => void
  name: string
}

interface SpotifyPlaybackState {
  paused: boolean
  position: number
  duration: number
  track_window: {
    current_track: {
      id: string
      uri: string
      name: string
      artists: Array<{ name: string }>
      album: { name: string; images: Array<{ url: string }> }
      duration_ms: number
    } | null
  }
}

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void
    Spotify?: {
      Player: new (config: {
        name: string
        getOAuthToken: (cb: (token: string) => void) => void
        volume?: number
      }) => SpotifyPlayerInstance
    }
  }
}

const player = ref<SpotifyPlayerInstance | null>(null)
const deviceId = ref<string>('')
const isReady = ref(false)
const isConnecting = ref(false)
const error = ref<string>('')
const volume = ref(0.33)
const playerState = ref<SpotifyPlaybackState | null>(null)
const currentTrack = computed(
  () => playerState.value?.track_window?.current_track ?? null
)
const paused = computed(() => playerState.value?.paused ?? true)
const position = ref(0)
const duration = computed(() => playerState.value?.duration ?? 0)

let sdkLoaded = false
let loadResolve: (() => void) | null = null
let loadPromise: Promise<void> | null = null

/** Errors the SDK can recover from by itself; see clearTransientError. */
const TRANSIENT_ERRORS = [
  'Spotify auth error',
  'Spotify init error',
  'The browser blocked Spotify'
]

let playbackErrorWindow: number[] = []
let destroyedByErrors = false
let lastSyncPosition = 0
let lastSyncTime = 0
let tickTimer: ReturnType<typeof setInterval> | null = null
let wasPlaying = false
let trackEndNotified = false
let onTrackEnd: (() => void) | null = null
let iosShouldBePlaying = false

let syncTimer: ReturnType<typeof setInterval> | null = null
let lastTrackUri = ''

function startTick() {
  stopTick()
  tickTimer = setInterval(() => {
    if (paused.value || !playerState.value) return
    const elapsed = Date.now() - lastSyncTime
    position.value = Math.min(lastSyncPosition + elapsed, duration.value)
    if (!trackEndNotified && duration.value > 0 && position.value >= duration.value - 2000) {
      trackEndNotified = true
      onTrackEnd?.()
    }
  }, 250)
}

function stopTick() {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}

/**
 * Single place that ingests a playback state, from SDK events or from
 * polling getCurrentState(). Starts/stops the progress tick only on real
 * transitions and fires onTrackEnd at most once per play-through.
 */
function applyState(state: SpotifyPlaybackState) {
  const uri = state.track_window?.current_track?.uri ?? ''
  if (uri !== lastTrackUri) {
    lastTrackUri = uri
    trackEndNotified = false
  }
  // Well away from the end again (e.g. same track queued twice): re-arm.
  if (state.duration > 0 && state.position < state.duration - 5000) {
    trackEndNotified = false
  }

  playerState.value = state
  if (state.paused) {
    stopTick()
    if (
      wasPlaying &&
      !trackEndNotified &&
      state.duration > 0 &&
      (state.position >= state.duration - 1500 ||
        position.value >= state.duration - 1500)
    ) {
      trackEndNotified = true
      onTrackEnd?.()
    }
    wasPlaying = false
  } else {
    if (!wasPlaying) startTick()
    wasPlaying = true
  }
  lastSyncPosition = state.position
  lastSyncTime = Date.now()
  position.value = state.position
}

/**
 * The SDK's player_state_changed events can be wrong: on the first track of
 * a freshly connected player they keep saying `paused` while audio plays.
 * getCurrentState() stays accurate, so poll it (it's local, no network).
 */
function startStateSync() {
  stopStateSync()
  syncTimer = setInterval(async () => {
    try {
      const state = await player.value?.getCurrentState()
      if (state) applyState(state)
    } catch {
      // player went away; the next init restarts syncing
    }
  }, 1000)
}

function stopStateSync() {
  if (syncTimer) {
    clearInterval(syncTimer)
    syncTimer = null
  }
}

function isIOS(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

let visibilityHandlerSetup = false

function setupVisibilityHandler() {
  if (visibilityHandlerSetup || !isIOS()) return
  visibilityHandlerSetup = true

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (!iosShouldBePlaying) return
    if (!deviceId.value) return

    const auth = useSpotifyAuth()
    const token = auth.getAccessToken()
    if (!token) return

    fetch(
      `https://api.spotify.com/v1/me/player/play?device_id=${deviceId.value}`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      }
    ).catch(() => {})
  })
}

function isFirefox(): boolean {
  return navigator.userAgent.includes('Firefox')
}

function loadSDK(): Promise<void> {
  if (sdkLoaded) return Promise.resolve()
  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve) => {
    loadResolve = resolve
    const script = document.createElement('script')
    script.src = 'https://sdk.scdn.co/spotify-player.js'
    script.async = true
    document.body.appendChild(script)
  })

  window.onSpotifyWebPlaybackSDKReady = () => {
    sdkLoaded = true
    loadResolve?.()
  }

  return loadPromise
}

export function useSpotifyPlayer() {
  setupVisibilityHandler()

  async function init(accessToken: string): Promise<boolean> {
    if (player.value) {
      await player.value.disconnect()
      player.value = null
    }

    destroyedByErrors = false
    playbackErrorWindow = []

    if (isFirefox()) {
      error.value =
        'Spotify Web Playback SDK does not work in Firefox. Use Chrome or Edge.'
      return true
    }

    isConnecting.value = true
    error.value = ''
    isReady.value = false

    try {
      await loadSDK()

      if (!window.Spotify) {
        throw new Error('Spotify Web Playback SDK failed to load')
      }

      const p = new window.Spotify!.Player({
        name: 'Quefy Room Player',
        getOAuthToken: async (cb: (token: string) => void) => {
          const auth = useSpotifyAuth()
          let token = auth.getAccessToken()
          if (!token) {
            try {
              await auth.refreshToken()
            } catch {
              // fall back to the token the player was created with
            }
            token = auth.getAccessToken()
          }
          cb(token ?? accessToken)
        },
        volume: 0.33
      })
      player.value = p

      let readyResolve: (ok: boolean) => void
      const readyPromise = new Promise<boolean>((resolve) => {
        readyResolve = resolve
      })

      p.addListener('ready', ({ device_id }: { device_id: string }) => {
        deviceId.value = device_id
        clearTransientError()
        readyResolve(true)
      })

      p.addListener('autoplay_failed', () => {
        error.value =
          'The browser blocked Spotify from starting on its own. Press play to start it.'
      })

      p.addListener('not_ready', () => {
        isReady.value = false
      })

      p.addListener(
        'player_state_changed',
        (state: SpotifyPlaybackState | null) => {
          if (state) applyState(state)
          else playerState.value = null
          if (state && !state.paused) clearTransientError()
        }
      )

      p.addListener('initialization_error', (e: { message: string }) => {
        error.value = `Spotify init error: ${e.message}`
        readyResolve(false)
      })

      p.addListener('authentication_error', (e: { message: string }) => {
        error.value = `Spotify auth error: ${e.message}`
        readyResolve(false)
      })

      p.addListener('account_error', (e: { message: string }) => {
        error.value = `Spotify Premium required: ${e.message}`
        readyResolve(false)
      })

      p.addListener('playback_error', () => {
        if (destroyedByErrors) return
        if (!playerState.value || playerState.value.paused) return

        const now = Date.now()
        playbackErrorWindow = playbackErrorWindow.filter((t) => now - t < 10000)
        playbackErrorWindow.push(now)

        if (playbackErrorWindow.length >= 3) {
          destroyedByErrors = true
          p.disconnect()
          player.value = null
          isReady.value = false
          deviceId.value = ''
          playerState.value = null
          error.value =
            'Spotify playback keeps failing. Try a different track or check your account/region.'
        }
      })

      const connected = await p.connect()
      if (!connected) {
        error.value = 'Spotify device failed to register'
        isConnecting.value = false
        return false
      }

      const ready = await readyPromise
      if (!ready) {
        isConnecting.value = false
        return false
      }

      await fetch('https://api.spotify.com/v1/me/player', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ device_ids: [deviceId.value], play: false })
      })

      let found = false
      for (let attempt = 0; attempt < 5; attempt++) {
        const devices = await listDevices(accessToken)
        found = devices.some((d: { id: string }) => d.id === deviceId.value)
        if (found) break
        if (attempt < 4) await new Promise((r) => setTimeout(r, 1000))
      }
      if (!found) {
        error.value =
          'Spotify device was created but not found in your available devices. Try opening Spotify and playing a song first.'
        isConnecting.value = false
        return false
      }

      isReady.value = true
      isConnecting.value = false
      startStateSync()
      return true
    } catch (err: unknown) {
      error.value = `Failed to initialize Spotify player: ${errorMessage(err)}`
      isConnecting.value = false
      return false
    }
  }

  async function listDevices(token: string): Promise<Array<{ id: string }>> {
    try {
      const res = await fetch('https://api.spotify.com/v1/me/player/devices', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) return []
      const data = (await res.json()) as { devices: Array<{ id: string }> }
      return data.devices ?? []
    } catch {
      return []
    }
  }

  async function play(): Promise<void> {
    iosShouldBePlaying = true
    let resumeError = ''
    try {
      await player.value?.resume()
    } catch (err: unknown) {
      resumeError = err instanceof Error ? err.message : 'unknown error'
    }

    let iosFallbackError = ''
    if (isIOS() && currentTrack.value && deviceId.value) {
      const auth = useSpotifyAuth()
      let token = auth.getAccessToken()
      if (!token) {
        const refreshed = await auth.refreshToken()
        if (refreshed) {
          token = auth.getAccessToken()
        }
      }

      if (token) {
        const res = await fetch(
          `https://api.spotify.com/v1/me/player/play?device_id=${deviceId.value}`,
          {
            method: 'PUT',
            headers: { Authorization: `Bearer ${token}` }
          }
        )
        if (!res.ok) {
          const body = await res.text().catch(() => '')
          iosFallbackError = body || `HTTP ${res.status}`
        }
      } else {
        iosFallbackError = 'No Spotify access token available'
      }
    }

    if (!resumeError && !iosFallbackError) {
      error.value = ''
      return
    }

    if (resumeError && iosFallbackError) {
      error.value = `Failed to resume Spotify playback: SDK (${resumeError}), iOS fallback (${iosFallbackError})`
      return
    }

    if (resumeError) {
      error.value = `Failed to resume Spotify playback: ${resumeError}`
      return
    }

    error.value = `Spotify iOS fallback failed: ${iosFallbackError}`
  }

  async function pause(): Promise<void> {
    iosShouldBePlaying = false
    try {
      // Only pause if this device is actually playing. A pause sent while
      // nothing is loaded is remembered by the SDK and applied to the next
      // track ~1s after it starts (e.g. a YouTube song ends, the Spotify one
      // after it starts, then silently stops).
      const state = await player.value?.getCurrentState()
      if (!state || state.paused) return
      await player.value?.pause()
    } catch (err) {
      error.value = `Failed to pause Spotify playback: ${err instanceof Error ? err.message : 'unknown error'}`
    }
  }

  async function seek(positionMs: number): Promise<void> {
    try {
      await player.value?.seek(positionMs)
      lastSyncPosition = positionMs
      lastSyncTime = Date.now()
      position.value = positionMs
    } catch (err) {
      error.value = `Failed to seek Spotify track: ${err instanceof Error ? err.message : 'unknown error'}`
    }
  }

  async function nextTrack(): Promise<void> {
    try {
      await player.value?.nextTrack()
    } catch (err) {
      error.value = `Failed to skip Spotify track: ${err instanceof Error ? err.message : 'unknown error'}`
    }
  }

  /**
   * Unlock SDK playback for this page. Call synchronously from a click or
   * key handler; afterwards Spotify may start tracks without a gesture
   * (e.g. when a YouTube song ends and a Spotify one is next).
   */
  function activate() {
    player.value?.activateElement().catch(() => {})
  }

  function setVolume(v: number) {
    volume.value = Math.max(0, Math.min(1, v))
    player.value?.setVolume(volume.value).catch(() => {})
  }

  function destroy() {
    stopTick()
    stopStateSync()
    playbackErrorWindow = []
    destroyedByErrors = false
    player.value?.disconnect()
    player.value = null
    isReady.value = false
    deviceId.value = ''
    playerState.value = null
  }

  /**
   * The SDK reports some errors and then recovers on its own (e.g. an auth
   * error until it has a fresh token). Clear those once it is ready or plays.
   */
  function clearTransientError() {
    if (TRANSIENT_ERRORS.some((prefix) => error.value.startsWith(prefix))) {
      error.value = ''
    }
  }

  function resetErrors() {
    playbackErrorWindow = []
    destroyedByErrors = false
  }

  function setOnTrackEnd(cb: (() => void) | null) {
    onTrackEnd = cb
  }

  return {
    deviceId,
    isReady,
    isConnecting,
    error,
    volume,
    playerState,
    currentTrack,
    paused,
    position,
    duration,
    init,
    play,
    pause,
    seek,
    nextTrack,
    setVolume,
    destroy,
    resetErrors,
    setOnTrackEnd,
    activate
  }
}
