/**
 * webOS starts its screensaver after a few minutes without remote input,
 * even while this app plays music. Before it does, the TV asks the apps
 * registered with tvpower; answering `ack: false` keeps it off.
 */

interface PalmBridge {
  onservicecallback: (message: string) => void
  call: (uri: string, params: string) => void
  cancel?: () => void
}

const SERVICE = 'luna://com.webos.service.tvpower/power'
const CLIENT = 'com.quefy.tv'

/**
 * Keep the screensaver off while `shouldBlock()` is true (e.g. while the room
 * plays). Returns a function that stops answering. Does nothing off webOS.
 */
export function blockScreensaverWhile(shouldBlock: () => boolean): () => void {
  const Bridge = (globalThis as { PalmServiceBridge?: new () => PalmBridge })
    .PalmServiceBridge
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
      `${SERVICE}/responseScreenSaverRequest`,
      JSON.stringify({
        clientName: CLIENT,
        ack: !shouldBlock(),
        timestamp: request.timestamp
      })
    )
  }
  subscription.call(
    `${SERVICE}/registerScreenSaverRequest`,
    JSON.stringify({ subscribe: true, clientName: CLIENT })
  )
  return () => {
    subscription.onservicecallback = () => {}
    subscription.cancel?.()
  }
}
