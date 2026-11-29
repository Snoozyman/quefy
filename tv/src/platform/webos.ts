import type { Platform } from './types'

/** LG webOS: luna services through the PalmServiceBridge WebAppManager adds. */

interface PalmBridge {
  onservicecallback: (message: string) => void
  call: (uri: string, params: string) => void
  cancel?: () => void
}

interface NetworkStatus {
  wired?: { state?: string; ipAddress?: string }
  wifi?: { state?: string; ipAddress?: string }
}

const POWER = 'luna://com.webos.service.tvpower/power'
const CLIENT = 'com.quefy.tv'

function bridgeClass(): (new () => PalmBridge) | undefined {
  return (globalThis as { PalmServiceBridge?: new () => PalmBridge })
    .PalmServiceBridge
}

export function isWebOS(): boolean {
  return !!bridgeClass()
}

/** The TV's IPv4 address, from webOS's connection manager. */
function tvAddress(): Promise<string | null> {
  const Bridge = bridgeClass()
  if (!Bridge) return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 4000)
    const bridge = new Bridge()
    bridge.onservicecallback = (message) => {
      clearTimeout(timer)
      try {
        const status = JSON.parse(message) as NetworkStatus
        const link = [status.wired, status.wifi].find(
          (l) => l?.state === 'connected' && l.ipAddress
        )
        resolve(link?.ipAddress ?? null)
      } catch {
        resolve(null)
      }
    }
    bridge.call('luna://com.webos.service.connectionmanager/getStatus', '{}')
  })
}

/**
 * webOS starts its screensaver after a few minutes without remote input,
 * even while this app plays music. Before it does, the TV asks the apps
 * registered with tvpower; answering `ack: false` keeps it off.
 */
function blockScreensaverWhile(shouldBlock: () => boolean): () => void {
  const Bridge = bridgeClass()
  if (!Bridge) return () => {}

  const subscription = new Bridge()
  // Replies go through their own bridge: a bridge handles one call.
  const replies: PalmBridge[] = []
  subscription.onservicecallback = (message) => {
    let request: { timestamp?: number | string }
    try {
      request = JSON.parse(message)
    } catch {
      return
    }
    if (request.timestamp === undefined) return
    const reply = new Bridge()
    reply.onservicecallback = () => {
      replies.splice(replies.indexOf(reply), 1)
    }
    replies.push(reply)
    reply.call(
      `${POWER}/responseScreenSaverRequest`,
      JSON.stringify({
        clientName: CLIENT,
        ack: !shouldBlock(),
        timestamp: request.timestamp
      })
    )
  }
  subscription.call(
    `${POWER}/registerScreenSaverRequest`,
    JSON.stringify({ subscribe: true, clientName: CLIENT })
  )
  return () => {
    subscription.onservicecallback = () => {}
    subscription.cancel?.()
  }
}

export const webos: Platform = {
  name: 'webos',
  // webOS delivers every remote key; Back arrives as a key because
  // appinfo.json sets disableBackHistoryAPI.
  setup: () => {},
  tvAddress,
  blockScreensaverWhile,
  exit: () => window.close()
}
