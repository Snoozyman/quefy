import { startPairing } from '#server/utils/tv-pairing'
import { getRedirectUri } from '#server/utils/spotify'

/**
 * Where phones open Quefy: QUEFY_PUBLIC_URL, else the Spotify redirect URI's
 * origin (phones must use that one to sign in to Spotify), else this request's.
 */
function publicOrigin(requestOrigin: string): string {
  const configured = process.env.QUEFY_PUBLIC_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (process.env.SPOTIFY_REDIRECT_URI) {
    try {
      return new URL(getRedirectUri()).origin
    } catch {
      // not a URL: fall through
    }
  }
  return requestOrigin
}

/** A TV starts pairing: returns the code to show (as a QR link) and its secret. */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ deviceId?: string; name?: string }>(event)
  const deviceId = body?.deviceId?.trim().slice(0, 64)
  if (!deviceId)
    throw createError({ statusCode: 400, statusMessage: 'Missing deviceId' })

  const pairing = startPairing(deviceId, (body?.name?.trim() || 'TV').slice(0, 40))
  if (!pairing)
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many TV pairings are open. Try again in a few minutes.'
    })

  const origin = publicOrigin(getRequestURL(event).origin)
  return { ...pairing, url: `${origin}/app/pair/${pairing.code}` }
})
