import { getRoom, setPlayer, verifyHost } from '#server/utils/room'
import {
  emitRoomUpdate,
  pauseIfPlaying,
  scheduleHostAbsence
} from '#server/utils/room-events'
import { claimPairing, findPairing, type SpotifyHandoff } from '#server/utils/tv-pairing'

function spotifyHandoff(value: unknown): SpotifyHandoff | null {
  const v = value as Partial<SpotifyHandoff> | null | undefined
  if (
    typeof v?.accessToken !== 'string' ||
    typeof v.refreshToken !== 'string' ||
    typeof v.expiresAt !== 'number'
  )
    return null
  return { accessToken: v.accessToken, refreshToken: v.refreshToken, expiresAt: v.expiresAt }
}

/**
 * The host's phone hands its room to the TV that shows `code`: the TV
 * becomes the room's player and receives the host token (and Spotify
 * sign-in) on its next poll.
 */
export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code') ?? ''
  const body = await readBody<{ roomId?: string; hostToken?: string; spotify?: unknown }>(event)
  if (!body?.roomId || !body.hostToken)
    throw createError({ statusCode: 400, statusMessage: 'Missing roomId or hostToken' })

  const room = getRoom(body.roomId)
  if (!room) throw createError({ statusCode: 404, statusMessage: 'Room not found' })
  if (!verifyHost(body.roomId, body.hostToken))
    throw createError({ statusCode: 403, statusMessage: 'Only the host can send a room to a TV' })

  const tv = findPairing(code)
  const result = { roomId: room.id, hostToken: room.hostToken, spotify: spotifyHandoff(body.spotify) }
  if (!tv || !claimPairing(code, result))
    throw createError({
      statusCode: 404,
      statusMessage: 'This TV code has expired or was already used. Show a new one on the TV.'
    })

  setPlayer(room.id, { id: tv.deviceId, name: tv.name })
  emitRoomUpdate(room.id, room)
  // Pause if the TV never connects.
  scheduleHostAbsence(room.id, () => pauseIfPlaying(room.id))
  return { ok: true, roomId: room.id }
})
