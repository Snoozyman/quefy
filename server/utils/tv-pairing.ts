import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

/**
 * Hand a room from a phone to a TV without typing on the TV:
 *
 * 1. The TV starts a pairing and shows its code as a QR link.
 * 2. The phone that hosts the room opens the link and claims the pairing,
 *    sending the room's host token (and its Spotify sign-in).
 * 3. The TV, polling with the pairing's secret, receives that once.
 *
 * Pairings live only in memory and expire after PAIRING_TTL_MS. Only the
 * TV knows the secret, so only it can collect what the phone sent.
 */

export const PAIRING_TTL_MS = 10 * 60_000
/** More open pairings than this are refused (nobody needs that many). */
export const MAX_PAIRINGS = 50
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 6

export interface SpotifyHandoff {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

export interface PairingResult {
  roomId: string
  hostToken: string
  spotify: SpotifyHandoff | null
}

interface Pairing {
  code: string
  secret: string
  deviceId: string
  name: string
  expiresAt: number
  result: PairingResult | null
}

const pairings = new Map<string, Pairing>()

function purge(now = Date.now()) {
  for (const [code, p] of pairings) if (p.expiresAt <= now) pairings.delete(code)
}

function newCode(): string {
  let code: string
  do {
    code = ''
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)]
  } while (pairings.has(code))
  return code
}

/** Start a pairing for the TV `deviceId`. Null when too many are open. */
export function startPairing(
  deviceId: string,
  name: string,
  now = Date.now()
): { code: string; secret: string; expiresAt: number } | null {
  purge(now)
  if (pairings.size >= MAX_PAIRINGS) return null
  const pairing: Pairing = {
    code: newCode(),
    secret: randomBytes(24).toString('hex'),
    deviceId,
    name,
    expiresAt: now + PAIRING_TTL_MS,
    result: null
  }
  pairings.set(pairing.code, pairing)
  return { code: pairing.code, secret: pairing.secret, expiresAt: pairing.expiresAt }
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase()
}

/** The open, unclaimed pairing for `code`, if any. */
export function findPairing(code: string, now = Date.now()) {
  purge(now)
  const p = pairings.get(normalizeCode(code))
  return p && !p.result ? { deviceId: p.deviceId, name: p.name } : null
}

/** The phone's side: attach the room to the pairing. False if gone or taken. */
export function claimPairing(code: string, result: PairingResult, now = Date.now()): boolean {
  purge(now)
  const p = pairings.get(normalizeCode(code))
  if (!p || p.result) return false
  p.result = result
  return true
}

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/**
 * The TV's side: 'pending' until the phone claims it, then the result
 * (once: the pairing is removed). Null for an unknown code or wrong secret.
 */
export function collectPairing(
  code: string,
  secret: string,
  now = Date.now()
): PairingResult | 'pending' | null {
  purge(now)
  const key = normalizeCode(code)
  const p = pairings.get(key)
  if (!p || !sameSecret(p.secret, secret)) return null
  if (!p.result) return 'pending'
  pairings.delete(key)
  return p.result
}

/** Tests only. */
export function resetPairings() {
  pairings.clear()
}
