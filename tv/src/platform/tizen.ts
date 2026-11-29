import type { Platform } from './types'

/**
 * Samsung Tizen: the `tizen` Web Device API and Samsung's `webapis` (loaded
 * by $WEBAPIS/webapis/webapis.js in the Tizen build's index.html). Every call
 * is guarded: a missing API or privilege only loses that feature.
 */

interface TizenApi {
  tvinputdevice?: {
    registerKey(name: string): void
    registerKeyBatch?(names: string[]): void
  }
  systeminfo?: {
    getPropertyValue(
      property: string,
      ok: (value: { ipAddress?: string; networkType?: string }) => void,
      err?: () => void
    ): void
  }
  application?: { getCurrentApplication(): { exit(): void } }
}

interface WebApis {
  network?: { getIp(): string }
  appcommon?: {
    setScreenSaver(state: number, ok?: () => void, err?: () => void): void
    AppCommonScreenSaverState?: {
      SCREEN_SAVER_OFF: number
      SCREEN_SAVER_ON: number
    }
  }
}

const tizenApi = () => (globalThis as { tizen?: TizenApi }).tizen
const webApis = () => (globalThis as { webapis?: WebApis }).webapis

export function isTizen(): boolean {
  return !!tizenApi()
}

/** Media keys reach a Tizen app only once registered (Back always does). */
const MEDIA_KEYS = [
  'MediaPlayPause',
  'MediaPlay',
  'MediaPause',
  'MediaFastForward',
  'MediaTrackNext'
]

function setup() {
  const input = tizenApi()?.tvinputdevice
  if (!input) return
  try {
    if (input.registerKeyBatch) return input.registerKeyBatch(MEDIA_KEYS)
  } catch {
    // fall back to one at a time
  }
  for (const key of MEDIA_KEYS) {
    try {
      input.registerKey(key)
    } catch {
      // not on this remote
    }
  }
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/

function systemInfoIp(property: string): Promise<string | null> {
  return new Promise((resolve) => {
    const info = tizenApi()?.systeminfo
    if (!info) return resolve(null)
    const timer = setTimeout(() => resolve(null), 3000)
    try {
      info.getPropertyValue(
        property,
        (value) => {
          clearTimeout(timer)
          resolve(
            value.ipAddress && IPV4.test(value.ipAddress)
              ? value.ipAddress
              : null
          )
        },
        () => {
          clearTimeout(timer)
          resolve(null)
        }
      )
    } catch {
      clearTimeout(timer)
      resolve(null)
    }
  })
}

/** The TV's IPv4 address: Samsung's network API, else Tizen's system info. */
async function tvAddress(): Promise<string | null> {
  try {
    const ip = webApis()?.network?.getIp()
    if (ip && IPV4.test(ip)) return ip
  } catch {
    // no webapis or no network.public privilege
  }
  return (
    (await systemInfoIp('ETHERNET_NETWORK')) ??
    (await systemInfoIp('WIFI_NETWORK'))
  )
}

/** Tizen has a plain on/off switch; follow `shouldBlock()` every few seconds. */
function blockScreensaverWhile(shouldBlock: () => boolean): () => void {
  const common = webApis()?.appcommon
  const states = common?.AppCommonScreenSaverState
  if (!common || !states) return () => {}
  let blocked: boolean | undefined
  const set = (block: boolean) => {
    if (block === blocked) return
    blocked = block
    try {
      common.setScreenSaver(
        block ? states.SCREEN_SAVER_OFF : states.SCREEN_SAVER_ON
      )
    } catch {
      // not allowed on this TV
    }
  }
  set(shouldBlock())
  const timer = setInterval(() => set(shouldBlock()), 5000)
  return () => {
    clearInterval(timer)
    set(false)
  }
}

function exit() {
  try {
    tizenApi()?.application?.getCurrentApplication().exit()
  } catch {
    window.close()
  }
}

export const tizen: Platform = {
  name: 'tizen',
  setup,
  tvAddress,
  blockScreensaverWhile,
  exit
}
