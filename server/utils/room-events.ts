import type { EventStream } from 'h3'
import { getRoom, isPlayerDevice, onRoomDeleted, pauseRoom, toRoomState } from './room'
import type { Room } from './room'

const roomClients = new Map<string, Set<EventStream>>()
/** Host streams per room, with the device id each one connected as. */
const hostStreams = new Map<string, Map<EventStream, string | undefined>>()
const hostGraceTimers = new Map<string, ReturnType<typeof setTimeout>>()

/** How long a host may be disconnected (e.g. SSE reconnect) before pausing. */
export const HOST_GRACE_MS = 15_000

/**
 * Whether the device that plays the room's audio has its stream open: any
 * host stream while no player is chosen, otherwise the chosen device's.
 */
export function playerConnected(roomId: string): boolean {
  const room = getRoom(roomId)
  const streams = hostStreams.get(roomId)
  if (!room || !streams) return false
  for (const deviceId of streams.values()) {
    if (isPlayerDevice(room, deviceId)) return true
  }
  return false
}

/**
 * Run `onExpire` unless the room's player (re)connects within
 * HOST_GRACE_MS. Stops a brief network blip from pausing the room for
 * everyone. Does nothing while the player is connected.
 */
export function scheduleHostAbsence(roomId: string, onExpire: () => void) {
  cancelHostAbsence(roomId)
  if (playerConnected(roomId)) return
  hostGraceTimers.set(
    roomId,
    setTimeout(() => {
      hostGraceTimers.delete(roomId)
      if (!playerConnected(roomId)) onExpire()
    }, HOST_GRACE_MS)
  )
}

function cancelHostAbsence(roomId: string) {
  const timer = hostGraceTimers.get(roomId)
  if (timer) clearTimeout(timer)
  hostGraceTimers.delete(roomId)
}

export function registerRoomClient(roomId: string, stream: EventStream): void {
  if (!roomClients.has(roomId)) {
    roomClients.set(roomId, new Set())
  }
  roomClients.get(roomId)!.add(stream)
}

/** A host browser connected; `deviceId` tells a TV apart from a phone. */
export function registerHostStream(
  roomId: string,
  stream: EventStream,
  deviceId?: string
): void {
  if (!hostStreams.has(roomId)) hostStreams.set(roomId, new Map())
  hostStreams.get(roomId)!.set(stream, deviceId)
  if (playerConnected(roomId)) cancelHostAbsence(roomId)
  registerRoomClient(roomId, stream)
}

export function isHostDisconnect(roomId: string, stream: EventStream): boolean {
  return hostStreams.get(roomId)?.has(stream) ?? false
}

export function unregisterRoomClient(
  roomId: string,
  stream: EventStream
): void {
  const hosts = hostStreams.get(roomId)
  if (hosts) {
    hosts.delete(stream)
    if (hosts.size === 0) hostStreams.delete(roomId)
  }
  const clients = roomClients.get(roomId)
  if (clients) {
    clients.delete(stream)
    if (clients.size === 0) {
      roomClients.delete(roomId)
    }
  }
}

export function emitRoomUpdate(roomId: string, room: Room) {
  const clients = roomClients.get(roomId)
  if (!clients || clients.size === 0) return

  const data = JSON.stringify(toRoomState(room))
  for (const stream of clients) {
    stream.push({ data, event: 'room-update' }).catch((err: unknown) => {
      console.error('Failed to push SSE event:', err)
      clients.delete(stream)
    })
  }
}

/** Pause the room (its player went away) and tell everyone. */
export function pauseIfPlaying(roomId: string) {
  const room = getRoom(roomId)
  if (room && pauseRoom(roomId)) emitRoomUpdate(roomId, room)
}

/** Tell every client the room is gone and close their streams. */
function closeRoomStreams(roomId: string) {
  const clients = roomClients.get(roomId)
  roomClients.delete(roomId)
  hostStreams.delete(roomId)
  cancelHostAbsence(roomId)
  if (!clients) return
  for (const stream of clients) {
    stream
      .push({ event: 'room-deleted', data: roomId })
      .catch(() => {})
      .finally(() => stream.close())
  }
}

// Registered when this module first loads, which happens before any stream
// exists (events.ts imports it), so no open stream can be missed.
onRoomDeleted(closeRoomStreams)
