import { expect, test, describe } from 'bun:test'
import {
  createRoom,
  getRoom,
  verifyHost,
  addToQueue,
  removeFromQueue,
  togglePlay,
  skipSong,
  exportRoom,
  listRooms,
  deleteRoom,
  onRoomDeleted,
  toRoomState,
  reorderQueue,
  setPosition,
  ROOM_TTL_MS,
  setPlayer,
  isPlayerDevice,
  bulkAddToQueue
} from '../server/utils/room'

describe('createRoom', () => {
  test('creates a room with expected structure', () => {
    const room = createRoom()
    expect(room.id).toMatch(/^[A-Z0-9]{4}$/)
    expect(room.hostToken).toBeTruthy()
    expect(room.queue).toEqual([])
    expect(room.currentSong).toBeNull()
    expect(room.isPlaying).toBe(false)
    expect(room.createdAt).toBeGreaterThan(0)
    expect(room.title).toBeTruthy()
  })

  test('creates room with custom title', () => {
    const room = createRoom('My Jam Session')
    expect(room.title).toBe('My Jam Session')
  })

  test('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 50 }, () => createRoom().id))
    expect(ids.size).toBe(50)
  })
})

describe('getRoom', () => {
  test('returns undefined for non-existent room', () => {
    expect(getRoom('NONEXIST')).toBeUndefined()
  })

  test('returns the created room', () => {
    const room = createRoom()
    const found = getRoom(room.id)
    expect(found).toBeDefined()
    expect(found!.id).toBe(room.id)
    expect(found!.hostToken).toBe(room.hostToken)
  })
})

describe('verifyHost', () => {
  test('returns true for correct token', () => {
    const room = createRoom()
    expect(verifyHost(room.id, room.hostToken)).toBe(true)
  })

  test('returns false for wrong token', () => {
    const room = createRoom()
    expect(verifyHost(room.id, 'wrong-token')).toBe(false)
  })

  test('returns false for non-existent room', () => {
    expect(verifyHost('NOPE', 'anything')).toBe(false)
  })
})

describe('addToQueue', () => {
  test('adds a song to the queue', () => {
    const room = createRoom()
    const song = addToQueue(room.id, {
      source: 'youtube',
      videoId: 'dQw4w9WgXcQ',
      title: 'Never Gonna Give You Up',
      url: 'https://example.com/audio',
      addedBy: 'Alice'
    })
    expect(song).not.toBeNull()
    expect(song!.id).toBeTruthy()
    expect(song!.videoId).toBe('dQw4w9WgXcQ')
    expect(song!.title).toBe('Never Gonna Give You Up')
    expect(song!.addedBy).toBe('Alice')
    expect(song!.addedAt).toBeGreaterThan(0)

    const updated = getRoom(room.id)
    expect(updated!.queue).toHaveLength(1)
    expect(updated!.queue[0]!.id).toBe(song!.id)
  })

  test('defaults addedBy to Anonymous', () => {
    const room = createRoom()
    const song = addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Test',
      url: 'url',
      addedBy: ''
    })
    expect(song!.addedBy).toBe('Anonymous')
  })

  test('returns null for non-existent room', () => {
    const song = addToQueue('NOPE', {
      source: 'youtube',
      videoId: 'abc',
      title: 'Test',
      url: 'url',
      addedBy: 'Alice'
    })
    expect(song).toBeNull()
  })
})

describe('autoplay when adding to an idle room', () => {
  const yt = (title: string) => ({
    source: 'youtube' as const,
    videoId: title,
    title,
    url: 'url',
    addedBy: 'Alice'
  })

  test('starts the song when nothing is current and the queue is empty', () => {
    const room = createRoom()
    const song = addToQueue(room.id, yt('a'), { autoplay: true })
    const r = getRoom(room.id)!
    expect(r.currentSong?.id).toBe(song!.id)
    expect(r.queue).toEqual([])
    expect(r.isPlaying).toBe(true)
    expect(r.position).toBe(0)
  })

  test('only queues without autoplay (no player connected)', () => {
    const room = createRoom()
    addToQueue(room.id, yt('a'))
    const r = getRoom(room.id)!
    expect(r.currentSong).toBeNull()
    expect(r.queue).toHaveLength(1)
    expect(r.isPlaying).toBe(false)
  })

  test('only queues when songs are already waiting', () => {
    const room = createRoom()
    addToQueue(room.id, yt('a'))
    addToQueue(room.id, yt('b'), { autoplay: true })
    const r = getRoom(room.id)!
    expect(r.currentSong).toBeNull()
    expect(r.queue).toHaveLength(2)
    expect(r.isPlaying).toBe(false)
  })

  test('leaves a paused current song paused', () => {
    const room = createRoom()
    addToQueue(room.id, yt('a'))
    togglePlay(room.id, room.hostToken)
    togglePlay(room.id, room.hostToken)
    addToQueue(room.id, yt('b'), { autoplay: true })
    const r = getRoom(room.id)!
    expect(r.currentSong?.title).toBe('a')
    expect(r.isPlaying).toBe(false)
    expect(r.queue).toHaveLength(1)
  })

  test('restarts a room that ran out of songs', () => {
    const room = createRoom()
    addToQueue(room.id, yt('a'), { autoplay: true })
    skipSong(room.id, room.hostToken)
    expect(getRoom(room.id)!.isPlaying).toBe(false)
    addToQueue(room.id, yt('b'), { autoplay: true })
    const r = getRoom(room.id)!
    expect(r.currentSong?.title).toBe('b')
    expect(r.isPlaying).toBe(true)
  })

  test('a bulk import starts its first song and queues the rest', () => {
    const room = createRoom()
    bulkAddToQueue(room.id, [yt('a'), yt('b'), yt('c')], { autoplay: true })
    const r = getRoom(room.id)!
    expect(r.currentSong?.title).toBe('a')
    expect(r.queue.map((s) => s.title)).toEqual(['b', 'c'])
    expect(r.isPlaying).toBe(true)
  })
})

describe('removeFromQueue', () => {
  test('removes a song by id', () => {
    const room = createRoom()
    const song = addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Test',
      url: 'url',
      addedBy: 'Alice'
    })!
    const ok = removeFromQueue(room.id, song.id, room.hostToken)
    expect(ok).toBe(true)
    expect(getRoom(room.id)!.queue).toHaveLength(0)
  })

  test('rejects removal with wrong host token', () => {
    const room = createRoom()
    const song = addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Test',
      url: 'url',
      addedBy: 'Alice'
    })!
    const ok = removeFromQueue(room.id, song.id, 'wrong-token')
    expect(ok).toBe(false)
    expect(getRoom(room.id)!.queue).toHaveLength(1)
  })

  test('returns false for non-existent song', () => {
    const room = createRoom()
    const ok = removeFromQueue(room.id, 'no-such-id', room.hostToken)
    expect(ok).toBe(false)
  })
})

describe('togglePlay', () => {
  test('starts playing when queue has songs', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    const result = togglePlay(room.id, room.hostToken)
    expect(result).toBe(true)

    const updated = getRoom(room.id)!
    expect(updated.isPlaying).toBe(true)
    expect(updated.currentSong).not.toBeNull()
    expect(updated.currentSong!.title).toBe('Song A')
    expect(updated.queue).toHaveLength(0)
  })

  test('toggles play/pause', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    togglePlay(room.id, room.hostToken) // play
    const paused = togglePlay(room.id, room.hostToken) // pause
    expect(paused).toBe(true)
    expect(getRoom(room.id)!.isPlaying).toBe(false)

    const played = togglePlay(room.id, room.hostToken) // play again
    expect(played).toBe(true)
    expect(getRoom(room.id)!.isPlaying).toBe(true)
  })

  test('fails with empty queue and no current song', () => {
    const room = createRoom()
    const result = togglePlay(room.id, room.hostToken)
    expect(result).toBe(false)
  })

  test('fails with wrong host token', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    const result = togglePlay(room.id, 'wrong-token')
    expect(result).toBe(false)
  })
})

describe('skipSong', () => {
  test('advances to the next song in queue', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'def',
      title: 'Song B',
      url: 'url',
      addedBy: 'Bob'
    })
    togglePlay(room.id, room.hostToken) // starts playing Song A, queue has [Song B]

    expect(getRoom(room.id)!.currentSong!.title).toBe('Song A')

    const next = skipSong(room.id, room.hostToken)
    expect(next).not.toBeNull()
    expect(next!.title).toBe('Song B')
    expect(getRoom(room.id)!.currentSong!.title).toBe('Song B')
    expect(getRoom(room.id)!.queue).toHaveLength(0)
  })

  test('returns null and clears current when queue is empty', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    togglePlay(room.id, room.hostToken) // plays Song A, queue empty

    const result = skipSong(room.id, room.hostToken)
    expect(result).toBeNull()
    expect(getRoom(room.id)!.currentSong).toBeNull()
    expect(getRoom(room.id)!.isPlaying).toBe(false)
  })

  test('fails with wrong host token', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    togglePlay(room.id, room.hostToken)

    const result = skipSong(room.id, 'wrong-token')
    expect(result).toBeNull()
  })
})

describe('exportRoom', () => {
  test('returns room data as plain object', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'youtube',
      videoId: 'abc',
      title: 'Song A',
      url: 'url',
      addedBy: 'Alice'
    })
    togglePlay(room.id, room.hostToken)

    const data = exportRoom(room.id)!
    expect(data).not.toBeNull()
    expect(data).toHaveProperty('id', room.id)
    expect(data).toHaveProperty('queue')
    expect(data).toHaveProperty('currentSong')
    expect(data).not.toHaveProperty('hostToken')
  })

  test('returns null for non-existent room', () => {
    expect(exportRoom('NOPE')).toBeNull()
  })
})

describe('listRooms', () => {
  test('returns active rooms with summary fields', () => {
    const r1 = createRoom('Room A')
    const r2 = createRoom('Room B')
    const rooms = listRooms()
    expect(rooms.length).toBeGreaterThanOrEqual(2)
    const found = rooms.filter((r) => r.id === r1.id || r.id === r2.id)
    expect(found).toHaveLength(2)
    for (const r of found) {
      expect(r).toHaveProperty('title')
      expect(r).toHaveProperty('queueCount')
      expect(r).toHaveProperty('createdAt')
    }
  })
})

describe('room lifecycle', () => {
  test('default title uses the room id', () => {
    const room = createRoom()
    expect(room.title).toBe(`${room.id}'s Room`)
  })

  test('expired rooms are invisible to getRoom and verifyHost', () => {
    const room = createRoom()
    room.createdAt = Date.now() - ROOM_TTL_MS
    expect(verifyHost(room.id, room.hostToken)).toBe(false)
    expect(getRoom(room.id)).toBeUndefined()
  })

  test('deleting a room notifies listeners', () => {
    const deleted: string[] = []
    onRoomDeleted((id) => deleted.push(id))
    const room = createRoom()
    expect(deleteRoom(room.id)).toBe(true)
    expect(deleted).toContain(room.id)
    expect(getRoom(room.id)).toBeUndefined()
  })
})

describe('toRoomState', () => {
  test('omits the host token and keeps every song field', () => {
    const room = createRoom()
    addToQueue(room.id, {
      source: 'soundcloud',
      title: 'SC',
      addedBy: 'A',
      trackUrl: 'https://soundcloud.com/a/b'
    })
    const state = toRoomState(room)
    expect(JSON.stringify(state)).not.toContain(room.hostToken)
    expect(state.queue[0]!.trackUrl).toBe('https://soundcloud.com/a/b')
  })
})

describe('skipSong position', () => {
  test('resets the playback position', () => {
    const room = createRoom()
    for (const title of ['A', 'B']) {
      addToQueue(room.id, { source: 'youtube', title, addedBy: 'x' })
    }
    togglePlay(room.id, room.hostToken)
    setPosition(room.id, 42_000)
    expect(getRoom(room.id)!.position).toBe(42_000)
    skipSong(room.id, room.hostToken)
    expect(getRoom(room.id)!.position).toBe(0)
  })
})

describe('reorderQueue', () => {
  test('rejects duplicated ids', () => {
    const room = createRoom()
    const a = addToQueue(room.id, { source: 'youtube', title: 'A', addedBy: 'x' })!
    addToQueue(room.id, { source: 'youtube', title: 'B', addedBy: 'x' })
    expect(reorderQueue(room.id, [a.id, a.id], room.hostToken)).toBe(false)
  })
})

describe('room player', () => {
  test('new rooms play on any host device', () => {
    const room = createRoom()
    expect(toRoomState(room).player).toBeNull()
    expect(isPlayerDevice(room, undefined)).toBe(true)
    expect(isPlayerDevice(room, 'phone')).toBe(true)
  })

  test('once a player is chosen, only it plays', () => {
    const room = createRoom()
    expect(setPlayer(room.id, { id: 'tv', name: 'TV' })).toBe(true)
    expect(toRoomState(room).player).toEqual({ id: 'tv', name: 'TV' })
    expect(isPlayerDevice(room, 'tv')).toBe(true)
    expect(isPlayerDevice(room, 'phone')).toBe(false)
    expect(isPlayerDevice(room, undefined)).toBe(false)
    setPlayer(room.id, null)
    expect(isPlayerDevice(room, 'phone')).toBe(true)
  })

  test('rooms saved before players existed read as no player', () => {
    const room = createRoom()
    delete room.player
    expect(toRoomState(room).player).toBeNull()
  })
})
