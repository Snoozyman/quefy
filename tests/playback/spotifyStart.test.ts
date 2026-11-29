import { describe, expect, test } from 'bun:test'
import { createSpotifyStarter } from '../../app/playback/spotifyStart'
import { fakeSpotify } from './fakes'

type Call = { url: string; body: unknown }

function setup({
  responses = [200],
  token = 'tok' as string | null,
  refreshOk = false,
  playing = true,
  trackUri = 'spotify:track:a'
} = {}) {
  const spotify = fakeSpotify()
  const calls: Call[] = []
  const errors: string[] = []
  const queue = [...responses]
  const starter = createSpotifyStarter({
    player: spotify.player,
    getAccessToken: () => token,
    refreshToken: async () => refreshOk,
    isRoomPlaying: () => playing,
    currentTrackUri: () => trackUri,
    roomPosition: () => 42_000,
    onError: (m) => errors.push(m),
    sleep: async () => {},
    confirmDelayMs: 5,
    fetch: (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body ?? 'null')) })
      const status = url.endsWith('/me/player') ? 204 : (queue.shift() ?? 200)
      return new Response(status === 204 ? null : 'nope', { status })
    }) as typeof fetch
  })
  return { starter, spotify, calls, errors }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('createSpotifyStarter', () => {
  test('plays the track on this device from the room position', async () => {
    const { starter, calls, errors, spotify } = setup()
    await starter.start('spotify:track:a')
    expect(calls).toEqual([
      {
        url: 'https://api.spotify.com/v1/me/player/play?device_id=device-1',
        body: { uris: ['spotify:track:a'], position_ms: 42_000 }
      }
    ])
    expect(spotify.position.value).toBe(42_000)
    expect(errors).toEqual([])
  })

  test('re-sends a start that reports a false pause, at most twice', async () => {
    const { starter, calls, spotify } = setup()
    await starter.start('spotify:track:a')
    // The SDK has the track but says paused (the first-track quirk).
    spotify.state.value = { uri: 'spotify:track:a', paused: true }
    spotify.position.value = 3_000
    await wait(60)
    expect(calls).toHaveLength(3)
    expect(calls[1]?.body).toEqual({
      uris: ['spotify:track:a'],
      position_ms: 3_000
    })
  })

  test('does not re-send once Spotify is really playing', async () => {
    const { starter, calls, spotify } = setup()
    await starter.start('spotify:track:a')
    spotify.state.value = { uri: 'spotify:track:a', paused: false }
    await wait(20)
    expect(calls).toHaveLength(1)
  })

  test('on 404 makes this the active device, then retries', async () => {
    const { starter, calls, errors } = setup({ responses: [404, 200] })
    await starter.start('spotify:track:a')
    expect(calls.map((c) => c.url)).toEqual([
      'https://api.spotify.com/v1/me/player/play?device_id=device-1',
      'https://api.spotify.com/v1/me/player',
      'https://api.spotify.com/v1/me/player/play?device_id=device-1'
    ])
    expect(calls[1]?.body).toEqual({ device_ids: ['device-1'], play: false })
    expect(errors).toEqual([])
  })

  test('reports Premium being required on 403', async () => {
    const { starter, errors } = setup({ responses: [403] })
    await starter.start('spotify:track:a')
    expect(errors[0]).toStartWith('Spotify Premium required')
  })

  test('reports an expired session when the token cannot be refreshed', async () => {
    const { starter, calls, errors } = setup({ token: null })
    await starter.start('spotify:track:a')
    expect(calls).toEqual([])
    expect(errors).toEqual(['Spotify session expired. Reconnect Spotify.'])
  })

  test('does nothing while the room is paused', async () => {
    const { starter, calls } = setup({ playing: false })
    await starter.start('spotify:track:a')
    expect(calls).toEqual([])
  })

  test('gives up after repeated 404s', async () => {
    const { starter, errors } = setup({ responses: [404, 404, 404, 404] })
    await starter.start('spotify:track:a')
    expect(errors).toEqual(['Spotify device did not become ready. Try again.'])
  })
})

describe('warm-up', () => {
  function warm({
    sdkStarts = true,
    roomTrack = 'spotify:track:yt-is-current'
  } = {}) {
    const spotify = fakeSpotify()
    const plays: unknown[] = []
    let currentRoomTrack: string | undefined = roomTrack
    const starter = createSpotifyStarter({
      player: spotify.player,
      getAccessToken: () => 'tok',
      refreshToken: async () => false,
      isRoomPlaying: () => true,
      currentTrackUri: () => currentRoomTrack,
      roomPosition: () => 0,
      onError: () => {},
      sleep: async () => {},
      warmUpTimeoutMs: 50,
      fetch: (async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? 'null')) as { uris: string[] }
        plays.push(body)
        if (sdkStarts) spotify.state.value = { uri: body.uris[0]!, paused: false }
        return new Response(null, { status: 204 })
      }) as typeof fetch
    })
    return {
      starter,
      spotify,
      plays,
      setRoomTrack: (uri: string) => {
        currentRoomTrack = uri
      }
    }
  }

  test('plays the track muted from 0, pauses it, restores the volume', async () => {
    const { starter, spotify, plays } = warm()
    await starter.warmUp('spotify:track:next')
    expect(plays).toEqual([{ uris: ['spotify:track:next'], position_ms: 0 }])
    const order = spotify.calls.map((c) => c.join(':'))
    expect(order[0]).toBe('setVolume:0')
    expect(order).toContain('pause')
    expect(order.at(-1)).toBe('setVolume:0.5')
    expect(spotify.volume.value).toBe(0.5)
    expect(starter.isPrimed()).toBe(true)
  })

  test('runs once per device', async () => {
    const { starter, plays } = warm()
    await starter.warmUp('spotify:track:next')
    await starter.warmUp('spotify:track:next')
    expect(plays).toHaveLength(1)
  })

  test('a device primed by real playback is not warmed up', async () => {
    const { starter, plays } = warm()
    starter.markPrimed()
    await starter.warmUp('spotify:track:next')
    expect(plays).toEqual([])
  })

  test('gives up if Spotify never starts, restoring the volume', async () => {
    const { starter, spotify } = warm({ sdkStarts: false })
    await starter.warmUp('spotify:track:next')
    expect(starter.isPrimed()).toBe(false)
    expect(spotify.volume.value).toBe(0.5)
  })

  test('does not pause if the room has moved on to that Spotify song', async () => {
    const { starter, spotify, setRoomTrack } = warm()
    setRoomTrack('spotify:track:next')
    await starter.warmUp('spotify:track:next')
    expect(spotify.calls.map((c) => c[0])).not.toContain('pause')
    expect(spotify.volume.value).toBe(0.5)
  })
})
