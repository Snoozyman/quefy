import { isTizen, tizen } from './tizen'
import type { Platform } from './types'
import { isWebOS, webos } from './webos'

export { isKey, KEYS } from './keys'
export type { Platform } from './types'

/** A desktop browser (development): no TV APIs. */
const browser: Platform = {
  name: 'browser',
  setup: () => {},
  tvAddress: async () => null,
  blockScreensaverWhile: () => () => {},
  exit: () => window.close()
}

/** The TV the app runs on, detected at startup: one build per platform. */
export const platform: Platform = isTizen()
  ? tizen
  : isWebOS()
    ? webos
    : browser
