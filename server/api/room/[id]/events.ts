import {
  getRoom,
  toRoomState,
  verifyHost
} from '#server/utils/room'
import {
  pauseIfPlaying,
  registerHostStream,
  registerRoomClient,
  unregisterRoomClient,
  isHostDisconnect,
  scheduleHostAbsence
} from '#server/utils/room-events'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing room ID' })
  }

  const room = getRoom(id)
  if (!room) {
    throw createError({ statusCode: 404, statusMessage: 'Room not found' })
  }

  const query = getQuery(event)
  const hostToken = query.hostToken as string | undefined
  const deviceId = typeof query.device === 'string' ? query.device : undefined
  const isHost = hostToken && verifyHost(id, hostToken)

  const stream = createEventStream(event)
  if (isHost) {
    registerHostStream(id, stream, deviceId)
  } else {
    registerRoomClient(id, stream)
  }

  stream
    .push({ event: 'room-update', data: JSON.stringify(toRoomState(room)) })
    .catch(() => {})

  stream.onClosed(() => {
    const wasHost = isHostDisconnect(id, stream)
    unregisterRoomClient(id, stream)
    if (wasHost) scheduleHostAbsence(id, () => pauseIfPlaying(id))
  })

  return stream.send()
})
