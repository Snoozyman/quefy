import { desktop, isDesktop } from './desktop'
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

/** The device the app runs on, detected at startup. */
export const platform: Platform = isTizen()
  ? tizen
  : isWebOS()
    ? webos
    : isDesktop()
      ? desktop
      : browser

