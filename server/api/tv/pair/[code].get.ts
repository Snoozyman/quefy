import { collectPairing, findPairing } from '#server/utils/tv-pairing'

/**
 * With `?secret=` (the TV): `{ status: 'pending' }` until a phone claims the
 * pairing, then the room's host token and Spotify sign-in, once.
 * Without (the phone's pairing page): whether the code is still open.
 */
export default defineEventHandler((event) => {
  const code = getRouterParam(event, 'code') ?? ''
  const secret = getQuery(event).secret
  if (typeof secret !== 'string') {
    const pairing = findPairing(code)
    if (!pairing)
      throw createError({
        statusCode: 404,
        statusMessage: 'This TV code has expired or was already used. Show a new one on the TV.'
      })
    return { name: pairing.name }
  }

  const result = collectPairing(code, secret)
  if (!result)
    throw createError({ statusCode: 404, statusMessage: 'Pairing expired. Starting a new one.' })
  if (result === 'pending') return { status: 'pending' as const }
  return { status: 'paired' as const, ...result }
})
