import {
  verifyHost,
  setSpotifyConnected,
  getRoom,
  isPlayerDevice
} from '#server/utils/room'
import { emitRoomUpdate } from '#server/utils/room-events'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id)
    throw createError({ statusCode: 400, statusMessage: 'Missing room ID' })

  const body = await readBody<{ hostToken: string; deviceId?: string }>(event)
  if (!body?.hostToken)
    throw createError({ statusCode: 400, statusMessage: 'Missing hostToken' })

  if (!verifyHost(id, body.hostToken))
    throw createError({
      statusCode: 403,
      statusMessage: 'Only the host can disconnect Spotify'
    })

  // Only the device that plays the audio speaks for the room's Spotify: a
  // phone left as a remote must not mark it (dis)connected for the TV.
  const room = getRoom(id)
  if (room && isPlayerDevice(room, body.deviceId)) {
    setSpotifyConnected(id, false)
    emitRoomUpdate(id, room)
  }

  return { ok: true }
})
