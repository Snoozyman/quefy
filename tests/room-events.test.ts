import { describe, expect, test } from 'bun:test'
import type { EventStream } from 'h3'
import { createRoom, setPlayer } from '../server/utils/room'
import {
  playerConnected,
  registerHostStream,
  registerRoomClient,
  unregisterRoomClient
} from '../server/utils/room-events'

const stream = () => ({}) as EventStream

describe('player presence', () => {
  test('without a chosen player, any host stream counts', () => {
    const room = createRoom()
    expect(playerConnected(room.id)).toBe(false)
    const s = stream()
    registerHostStream(room.id, s, 'phone')
    expect(playerConnected(room.id)).toBe(true)
    unregisterRoomClient(room.id, s)
    expect(playerConnected(room.id)).toBe(false)
  })

  test('guests never count', () => {
    const room = createRoom()
    registerRoomClient(room.id, stream())
    expect(playerConnected(room.id)).toBe(false)
  })

  test('with a TV chosen, only its stream counts', () => {
    const room = createRoom()
    const phone = stream()
    registerHostStream(room.id, phone, 'phone')
    setPlayer(room.id, { id: 'tv', name: 'TV' })
    expect(playerConnected(room.id)).toBe(false)

    const tv = stream()
    registerHostStream(room.id, tv, 'tv')
    expect(playerConnected(room.id)).toBe(true)
    // The phone (now a remote) leaving doesn't matter.
    unregisterRoomClient(room.id, phone)
    expect(playerConnected(room.id)).toBe(true)
    unregisterRoomClient(room.id, tv)
    expect(playerConnected(room.id)).toBe(false)
  })
})
