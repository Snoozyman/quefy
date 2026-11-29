/**
 * Remote key codes. webOS and Tizen agree on most; where they differ both
 * are listed, so the app needs no per-platform branches.
 */
export const KEYS = {
  OK: [13],
  LEFT: [37],
  UP: [38],
  RIGHT: [39],
  DOWN: [40],
  /** OK, Play, Pause and Tizen's Play/Pause. */
  PLAY_PAUSE: [13, 415, 19, 10252],
  /** Right, Fast forward, and Next (webOS 425, Tizen 10233). */
  SKIP: [39, 417, 425, 10233],
  /** Back (webOS 461, Tizen 10009). */
  BACK: [461, 10009]
} as const

export function isKey(e: KeyboardEvent, codes: readonly number[]): boolean {
  return codes.includes(e.keyCode)
}
