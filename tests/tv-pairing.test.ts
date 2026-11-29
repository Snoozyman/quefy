import { beforeEach, describe, expect, test } from 'bun:test'
import {
  claimPairing,
  collectPairing,
  findPairing,
  MAX_PAIRINGS,
  PAIRING_TTL_MS,
  resetPairings,
  startPairing
} from '../server/utils/tv-pairing'

const result = { roomId: 'ABCD', hostToken: 'tok', spotify: null }

beforeEach(() => resetPairings())

describe('TV pairing', () => {
  test('the TV gets the room once, after the phone claims it', () => {
    const p = startPairing('tv-1', 'TV')!
    expect(p.code).toMatch(/^[A-Z2-9]{6}$/)
    expect(collectPairing(p.code, p.secret)).toBe('pending')
    expect(findPairing(p.code)).toEqual({ deviceId: 'tv-1', name: 'TV' })

    expect(claimPairing(p.code.toLowerCase(), result)).toBe(true)
    expect(collectPairing(p.code, p.secret)).toEqual(result)
    // Collected: gone.
    expect(collectPairing(p.code, p.secret)).toBeNull()
  })

  test('a claimed code cannot be claimed or found again', () => {
    const p = startPairing('tv-1', 'TV')!
    claimPairing(p.code, result)
    expect(findPairing(p.code)).toBeNull()
    expect(claimPairing(p.code, { ...result, roomId: 'EVIL' })).toBe(false)
  })

  test('only the secret collects the result', () => {
    const p = startPairing('tv-1', 'TV')!
    claimPairing(p.code, result)
    expect(collectPairing(p.code, 'wrong')).toBeNull()
    expect(collectPairing(p.code, p.secret)).toEqual(result)
  })

  test('pairings expire', () => {
    const now = Date.now()
    const p = startPairing('tv-1', 'TV', now)!
    expect(claimPairing(p.code, result, now + PAIRING_TTL_MS)).toBe(false)
    expect(collectPairing(p.code, p.secret, now + PAIRING_TTL_MS)).toBeNull()
  })

  test('refuses more than MAX_PAIRINGS open at once', () => {
    for (let i = 0; i < MAX_PAIRINGS; i++) expect(startPairing(`tv-${i}`, 'TV')).not.toBeNull()
    expect(startPairing('one-more', 'TV')).toBeNull()
  })
})
