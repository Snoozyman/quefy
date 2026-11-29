import { getRoom, setPlayer, verifyHost } from '#server/utils/room'
import {
  emitRoomUpdate,
  pauseIfPlaying,
  scheduleHostAbsence
} from '#server/utils/room-events'

/**
 * Choose the device that plays the room's audio: `{ deviceId, name }` for
 * "play here", or no deviceId for any host browser (the default).
 */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id)
    throw createError({ statusCode: 400, statusMessage: 'Missing room ID' })

  const body = await readBody<{
    hostToken?: string
    deviceId?: string
    name?: string
  }>(event)
  if (!body?.hostToken)
    throw createError({ statusCode: 400, statusMessage: 'Missing hostToken' })

  const room = getRoom(id)
  if (!room)
    throw createError({ statusCode: 404, statusMessage: 'Room not found' })
  if (!verifyHost(id, body.hostToken))
    throw createError({
      statusCode: 403,
      statusMessage: 'Only the host can choose where the room plays'
    })

  const deviceId = body.deviceId?.trim().slice(0, 64)
  const name = (body.name?.trim() || 'Browser').slice(0, 40)
  setPlayer(id, deviceId ? { id: deviceId, name } : null)
  emitRoomUpdate(id, room)
  // The new player may not be connected yet; pause if it never shows up.
  scheduleHostAbsence(id, () => pauseIfPlaying(id))

  return { ok: true }
})
