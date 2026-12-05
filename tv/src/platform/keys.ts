/**
 * Remote key codes. webOS and Tizen agree on most; where they differ both
 * are listed, so the app needs no per-platform branches. The desktop player
 * adds keyboard keys (Space, Escape) and media keys.
 */
export const KEYS = {
  OK: [13],
  LEFT: [37],
  UP: [38],
  RIGHT: [39],
  DOWN: [40],
  /** OK, Play, Pause, Tizen's Play/Pause, Space and the Play/Pause media key. */
  PLAY_PAUSE: [13, 415, 19, 10252, 32, 179],
  /** Right, Fast forward, Next (webOS 425, Tizen 10233) and the Next media key. */
  SKIP: [39, 417, 425, 10233, 176],
  /** Back (webOS 461, Tizen 10009) and Escape. */
  BACK: [461, 10009, 27]
} as const

export function isKey(e: KeyboardEvent, codes: readonly number[]): boolean {
  return codes.includes(e.keyCode)
}
