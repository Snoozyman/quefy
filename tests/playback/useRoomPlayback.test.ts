import { describe, expect, test } from 'bun:test'
import { ref } from 'vue'
import type { SongData } from '../../shared/types/room'
import {
  RETRY_LIMIT,
  useRoomPlayback
} from '../../app/playback/useRoomPlayback'
import {
  fakeApi,
  fakeAudio,
  fakeSpotify,
  flush,
  names,
  roomState,
  song
} from './fakes'

function setup(
  current: SongData | null,
  queue: SongData[] = [],
  { isPlaying = true, isHost = true, visible = true } = {}
) {
  const warmUps: string[] = []
  const startOptions: unknown[] = []
  let primed = 0
  const view = { visible }
  const room = roomState(current, queue, isPlaying)
  const audio = fakeAudio()
  const spotify = fakeSpotify()
  const server = fakeApi(room)
  const started: string[] = []
  const error = ref('')
  const playback = useRoomPlayback({
    roomState: room,
    isHost: ref(isHost),
    hasHostToken: () => isHost,
    error,
    audio: () => audio.handle,
    spotify: spotify.player,
    // Like the real starter: nothing happens while the room is paused.
    startSpotify: async (uri, options) => {
      if (!room.value.isPlaying) return
      started.push(uri)
      startOptions.push(options)
      spotify.state.value = { uri, paused: false }
    },
    api: server.api,
    userActivated: ref(true),
    spotifyWarmUp: {
      warmUp: async (uri) => {
        warmUps.push(uri)
      },
      markPrimed: () => {
        primed++
      }
    },
    pageVisible: () => view.visible,
    spotifyStallMs: 10,
    // Logged into the audio calls so tests can check it came before a pause.
    keepAliveForSpotify: (durationMs) => {
      audio.calls.push(['keepAlive', durationMs])
    }
  })
  return {
    room,
    audio,
    spotify,
    server,
    started,
    error,
    playback,
    warmUps,
    startOptions,
    primed: () => primed,
    view
  }
}

/** Move the room to `next`, as a live update or the server would. */
async function changeSong(t: ReturnType<typeof setup>, next: SongData) {
  t.room.value.currentSong = next
  await flush()
}

describe('song changes', () => {
  test('an audio song with a URL plays on <audio> and pauses Spotify', async () => {
    const t = setup(null)
    const next = song('youtube', { url: 'https://stream/a' })
    await changeSong(t, next)
    expect(names(t.spotify.calls)).toContain('pause')
    expect(t.audio.calls).toContainEqual(['play', 'https://stream/a', undefined])
  })

  test('a Spotify song pauses <audio> and starts Spotify', async () => {
    const t = setup(null)
    const next = song('spotify')
    await changeSong(t, next)
    // The anchor starts first so the page never goes silent (Android).
    expect(names(t.audio.calls)).toEqual(['keepAlive', 'pause'])
    expect(t.started).toEqual([next.trackUri!])
  })

  test('an audio song without a URL is resolved first, then played', async () => {
    const t = setup(null)
    const next = song('youtube')
    await changeSong(t, next)
    expect(t.server.calls).toContainEqual([
      'refreshAudio',
      { videoId: next.videoId }
    ])
    expect(t.audio.calls.find((c) => c[0] === 'play')?.[1]).toStartWith(
      'https://stream/'
    )
    expect(t.error.value).toBe('')
  })

  test('a song that cannot be resolved shows the error and is skipped', async () => {
    const t = setup(null, [song('youtube', { url: 'https://stream/b' })])
    t.server.setRefresh(async () => {
      throw new Error('Video unavailable')
    })
    await changeSong(t, song('youtube'))
    expect(t.error.value).toContain('Video unavailable')
    expect(names(t.server.calls)).toContain('skip')
  })

  test('a song resolved after the room was paused does not start', async () => {
    const t = setup(null)
    let release!: () => void
    t.server.setRefresh(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ url: 'https://late', title: 'x', durationMs: 1 })
        })
    )
    void changeSong(t, song('youtube'))
    await flush()
    t.room.value.isPlaying = false
    release()
    await flush()
    expect(names(t.audio.calls)).not.toContain('play')
  })
})

describe('loading state', () => {
  test('is on while an audio song starts and off once it plays', async () => {
    const t = setup(null)
    let release!: () => void
    t.server.setRefresh(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ url: 'https://s', title: 'x', durationMs: 1 })
        })
    )
    void changeSong(t, song('youtube'))
    await flush()
    expect(t.playback.audioLoading.value).toBe(true)
    release()
    await flush()
    expect(t.audio.playing.value).toBe(true)
    expect(t.playback.audioLoading.value).toBe(false)
  })

  test('a song change from another device stops the old song while the new one loads', async () => {
    const t = setup(null)
    await changeSong(t, song('youtube', { url: 'https://stream/old' }))
    expect(t.audio.playing.value).toBe(true)

    let release!: () => void
    t.server.setRefresh(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ url: 'https://stream/new', title: 'x', durationMs: 1 })
        })
    )
    // e.g. a phone acting as remote pressed skip: no local skip() ran.
    void changeSong(t, song('youtube'))
    await flush()
    expect(t.audio.calls).toContainEqual(['pause', true])
    expect(t.audio.playing.value).toBe(false)
    expect(t.playback.audioLoading.value).toBe(true)

    release()
    await flush()
    expect(t.audio.calls.at(-1)).toEqual(['play', 'https://stream/new', undefined])
    expect(t.playback.audioLoading.value).toBe(false)
  })

  test("a new song starts from the room's position, not the old song's", async () => {
    const t = setup(null)
    await changeSong(t, song('youtube', { url: 'https://stream/old' }))
    t.audio.currentTime.value = 101
    t.room.value.position = 0
    await changeSong(t, song('youtube'))
    // From the start (no start time), not from 101s.
    expect(t.audio.calls.at(-1)?.[0]).toBe('play')
    expect(t.audio.calls.at(-1)?.[2]).toBeUndefined()
  })

  test('ends when the room is paused', async () => {
    const t = setup(null)
    t.server.setRefresh(() => new Promise(() => {}))
    void changeSong(t, song('youtube'))
    await flush()
    t.room.value.isPlaying = false
    await flush()
    expect(t.playback.audioLoading.value).toBe(false)
  })
})

describe('togglePlay', () => {
  test('pauses both players when the room pauses', async () => {
    const current = song('youtube', { url: 'https://s' })
    const t = setup(current)
    t.audio.playing.value = true
    await t.playback.togglePlay()
    expect(t.room.value.isPlaying).toBe(false)
    expect(names(t.audio.calls)).toContain('pause')
    expect(names(t.spotify.calls)).toContain('pause')
  })

  test('room playing but silent here: Play starts it locally, room unchanged', async () => {
    const current = song('youtube', { url: 'https://s' })
    const t = setup(current)
    await t.playback.togglePlay()
    expect(t.server.calls).toEqual([])
    expect(t.audio.calls).toContainEqual(['play', 'https://s', undefined])
  })

  test('while a song is loading the button pauses the room', async () => {
    const t = setup(null)
    t.server.setRefresh(() => new Promise(() => {}))
    void changeSong(t, song('youtube'))
    await flush()
    await t.playback.togglePlay()
    expect(names(t.server.calls)).toContain('togglePlay')
    expect(t.room.value.isPlaying).toBe(false)
  })

  test('resuming a Spotify song the SDK still holds uses play(), not a new start', async () => {
    const current = song('spotify')
    const t = setup(null, [], { isPlaying: false })
    t.server.server.currentSong = current
    await changeSong(t, current) // the room loads with this song, paused
    t.spotify.state.value = { uri: current.trackUri!, paused: true }
    await t.playback.togglePlay()
    expect(t.room.value.isPlaying).toBe(true)
    expect(names(t.spotify.calls)).toContain('play')
    expect(t.started).toEqual([])
  })

  test('play from idle starts the first queued song', async () => {
    const first = song('youtube', { url: 'https://first' })
    const t = setup(null, [first], { isPlaying: false })
    await t.playback.togglePlay()
    await flush()
    expect(t.room.value.currentSong?.id).toBe(first.id)
    expect(t.audio.calls).toContainEqual(['play', 'https://first', undefined])
  })
})

describe('skip and track end', () => {
  test('skip keeps the iOS audio session alive and starts the next song', async () => {
    const next = song('youtube', { url: 'https://next' })
    const t = setup(song('youtube', { url: 'https://cur' }), [next])
    await t.playback.skip()
    await flush()
    expect(t.audio.calls[0]).toEqual(['pause', true])
    expect(t.room.value.currentSong?.id).toBe(next.id)
    expect(t.audio.calls).toContainEqual(['play', 'https://next', undefined])
  })

  test('skip at the end of the queue stops both players', async () => {
    const t = setup(song('youtube', { url: 'https://cur' }))
    await t.playback.skip()
    expect(t.room.value.currentSong).toBeNull()
    expect(t.audio.calls.at(-1)).toEqual(['pause', false])
    expect(names(t.spotify.calls)).toContain('pause')
  })

  test('a finished song with a known next URL starts it before the server answers', async () => {
    const next = song('youtube', { url: 'https://next' })
    const t = setup(song('youtube', { url: 'https://cur' }), [next])
    t.playback.onAudioEnded()
    await flush()
    // Started locally first, then the server skip was adopted.
    expect(t.audio.calls[0]).toEqual(['play', 'https://next', undefined])
    expect(names(t.server.calls)).toEqual(['skip'])
    expect(t.room.value.currentSong?.id).toBe(next.id)
    expect(t.room.value.currentSong?.url).toBe('https://next')
    // No second start of the same song.
    expect(t.audio.calls.filter((c) => c[0] === 'play')).toHaveLength(1)
  })

  test('a finished song without a known next URL goes through the server', async () => {
    const next = song('spotify')
    const t = setup(song('youtube', { url: 'https://cur' }), [next])
    t.playback.onAudioEnded()
    await flush()
    expect(names(t.server.calls)).toEqual(['skip'])
    expect(t.started).toEqual([next.trackUri!])
  })

  test('the Spotify track end callback skips', async () => {
    const next = song('youtube', { url: 'https://next' })
    const t = setup(null, [next])
    await changeSong(t, song('spotify'))
    t.spotify.trackEnd()
    await flush()
    expect(names(t.server.calls)).toContain('skip')
  })
})

describe('prefetch and recovery', () => {
  test('prefetches the next song once the current one has played 5s', async () => {
    const next = song('youtube')
    const t = setup(song('youtube', { url: 'https://cur' }), [next])
    t.audio.duration.value = 200
    t.audio.currentTime.value = 2
    await flush()
    expect(t.server.calls).toEqual([])
    t.audio.currentTime.value = 6
    await flush()
    expect(t.server.calls).toEqual([['refreshAudio', { videoId: next.videoId }]])
    expect(t.playback.upNextStatus.value[next.id]).toBe('ready')
  })

  test('prefetches during a Spotify song too', async () => {
    const next = song('soundcloud')
    const t = setup(null, [next])
    await changeSong(t, song('spotify'))
    t.spotify.durationMs.value = 200_000
    t.spotify.position.value = 6_000
    await flush()
    expect(t.server.calls).toContainEqual([
      'refreshAudio',
      { trackUrl: next.trackUrl }
    ])
  })

  test(`stops auto-refreshing an expired stream after ${RETRY_LIMIT} tries`, async () => {
    const current = song('youtube', { url: 'https://expired' })
    const t = setup(current)
    t.server.setRefresh(async () => {
      throw new Error('403')
    })
    // Each failed refresh also skips; keep the song current to retry it.
    for (let i = 0; i < RETRY_LIMIT; i++) {
      t.room.value.currentSong = current
      await t.playback.onAudioExpired()
    }
    t.room.value.currentSong = current
    await t.playback.onAudioExpired()
    expect(t.playback.retryExhausted.value).toBe(true)
    expect(t.error.value).toContain(`after ${RETRY_LIMIT} attempts`)
  })

  test('a manual refresh tries again after the limit and plays', async () => {
    const current = song('youtube', { url: 'https://expired' })
    const t = setup(current)
    t.playback.retryExhausted.value = true
    await t.playback.manualRefreshAudio()
    await flush()
    expect(t.playback.retryExhausted.value).toBe(false)
    expect(names(t.audio.calls)).toContain('play')
  })
})

describe('guests', () => {
  test('a guest never starts players or calls host endpoints', async () => {
    const t = setup(null, [song('youtube')], { isHost: false })
    await changeSong(t, song('youtube', { url: 'https://s' }))
    await t.playback.togglePlay()
    await t.playback.skip()
    expect(t.audio.calls).toEqual([])
    expect(t.server.calls).toEqual([])
  })
})

describe('Spotify warm-up', () => {
  test('warms up the next Spotify song while an audio song plays', async () => {
    const next = song('spotify')
    const t = setup(song('youtube', { url: 'https://s' }), [song('youtube'), next])
    await flush()
    expect(t.warmUps).toEqual([next.trackUri!])
  })

  test('not while paused, hidden, or with no Spotify song queued', async () => {
    for (const t of [
      setup(song('youtube', { url: 'https://s' }), [song('spotify')], { isPlaying: false }),
      setup(song('youtube', { url: 'https://s' }), [song('spotify')], { visible: false }),
      setup(song('youtube', { url: 'https://s' }), [song('youtube')]),
      setup(song('youtube', { url: 'https://s' }), [song('spotify')], { isHost: false })
    ]) {
      await flush()
      expect(t.warmUps).toEqual([])
    }
  })

  test('not when the current song is Spotify (its real start primes)', async () => {
    const t = setup(song('spotify'), [song('spotify')])
    await flush()
    expect(t.warmUps).toEqual([])
  })

  test('runs when the page becomes visible again', async () => {
    const next = song('spotify')
    const t = setup(song('youtube', { url: 'https://s' }), [next], { visible: false })
    await flush()
    t.view.visible = true
    t.playback.maybeWarmUpSpotify()
    expect(t.warmUps).toEqual([next.trackUri!])
  })

  test('a Spotify song playing while visible marks the device primed', async () => {
    const t = setup(null)
    await changeSong(t, song('spotify'))
    await flush()
    expect(t.primed()).toBeGreaterThan(0)
  })
})

describe('Spotify stall watchdog', () => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

  /** A Spotify song playing 40s into a 200s track. */
  async function playingSpotify() {
    const current = song('spotify')
    const t = setup(null, [song('youtube', { url: 'https://next' })])
    t.server.server.currentSong = current
    t.server.server.isPlaying = true
    await changeSong(t, current)
    t.spotify.durationMs.value = 200_000
    t.spotify.position.value = 40_000
    await flush()
    return { t, current }
  }

  test('re-sends a Spotify song that stopped on its own, from where it was', async () => {
    const { t, current } = await playingSpotify()
    t.spotify.state.value = { uri: current.trackUri!, paused: true }
    t.spotify.position.value = 0 // the SDK reloads the track
    await flush()
    await wait(30)
    expect(t.started).toEqual([current.trackUri!, current.trackUri!])
    expect(t.startOptions.at(-1)).toEqual({ positionMs: 40_000 })
  })

  test('leaves the end of a song to the track-end callback', async () => {
    const { t } = await playingSpotify()
    t.spotify.position.value = 199_000
    await flush()
    t.spotify.state.value = { uri: t.room.value.currentSong!.trackUri!, paused: true }
    await flush()
    await wait(30)
    expect(t.started).toHaveLength(1)
  })

  test('does nothing when the room was paused on purpose', async () => {
    const { t } = await playingSpotify()
    await t.playback.togglePlay() // pauses the room, then Spotify
    await flush()
    await wait(30)
    expect(t.room.value.isPlaying).toBe(false)
    expect(t.started).toHaveLength(1)
  })

  test('gives up after a few re-sends and asks the user', async () => {
    const { t, current } = await playingSpotify()
    for (let i = 0; i < 4; i++) {
      t.spotify.state.value = { uri: current.trackUri!, paused: true }
      await flush()
      await wait(30)
    }
    expect(t.started).toHaveLength(1 + 3)
    expect(t.error.value).toContain('Spotify keeps stopping')
  })
})

describe('keeping the page audible into a Spotify song', () => {
  test('starts the anchor in the last seconds of a song followed by Spotify', async () => {
    const next = song('spotify', { durationMs: 167_000 })
    const t = setup(song('youtube', { url: 'https://s' }), [next])
    t.audio.duration.value = 60
    t.audio.currentTime.value = 50
    await flush()
    expect(names(t.audio.calls)).not.toContain('keepAlive')
    t.audio.currentTime.value = 57
    await flush()
    t.audio.currentTime.value = 58
    await flush()
    expect(t.audio.calls.filter((c) => c[0] === 'keepAlive')).toEqual([
      ['keepAlive', 167_000]
    ])
  })

  test('not when the next song is not Spotify', async () => {
    const t = setup(song('youtube', { url: 'https://s' }), [song('youtube')])
    t.audio.duration.value = 60
    t.audio.currentTime.value = 58
    await flush()
    expect(names(t.audio.calls)).not.toContain('keepAlive')
  })

  test('a skip into a Spotify song starts the anchor before pausing', async () => {
    const t = setup(song('youtube', { url: 'https://s' }), [song('spotify')])
    await t.playback.skip()
    const order = names(t.audio.calls)
    expect(order.indexOf('keepAlive')).toBeGreaterThanOrEqual(0)
    expect(order.indexOf('keepAlive')).toBeLessThan(order.indexOf('pause'))
  })

  test('guests never start it', async () => {
    const t = setup(song('youtube', { url: 'https://s' }), [song('spotify')], {
      isHost: false
    })
    t.audio.duration.value = 60
    t.audio.currentTime.value = 58
    await flush()
    expect(names(t.audio.calls)).not.toContain('keepAlive')
  })
})
