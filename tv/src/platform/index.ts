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

/** How the app names the device it runs on and its keys, in its text. */
export const words =
  platform.name === 'desktop'
    ? {
        device: 'computer',
        /** What the room calls this player ("Playing on Computer"). */
        deviceName: 'Computer',
        devicePossessive: "computer's",
        playPauseKey: 'Space',
        skipKey: '→',
        backKey: 'Esc',
        /** The key the desktop shell shows the server's room page on. */
        controlsKey: 'F2'
      }
    : {
        device: 'TV',
        deviceName: 'TV',
        devicePossessive: "TV's",
        playPauseKey: 'OK',
        skipKey: '▶',
        backKey: 'Back',
        controlsKey: ''
      }
