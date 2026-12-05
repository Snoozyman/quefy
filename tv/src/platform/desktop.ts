import type { HostedRoom, Platform } from './types'

/**
 * The desktop player (desktop/, Electron): the shell's preload script hands
 * the page what it needs from the computer as `window.quefyDesktop`.
 */
export interface DesktopBridge {
  /** This computer's LAN IPv4 address, or null. */
  address(): Promise<string | null>
  /** Keep the display awake (true) or let it sleep again (false). */
  keepAwake(on: boolean): void
  /** The room this computer plays, for the room page F2 shows. */
  setRoom(room: HostedRoom | null): void
}

function bridge(): DesktopBridge | undefined {
  return (globalThis as { quefyDesktop?: DesktopBridge }).quefyDesktop
}

export function isDesktop(): boolean {
  return !!bridge()
}

/** Follow `shouldBlock()` every few seconds, as on Tizen. */
function blockScreensaverWhile(shouldBlock: () => boolean): () => void {
  const desktop = bridge()
  if (!desktop) return () => {}
  let blocked: boolean | undefined
  const set = (block: boolean) => {
    if (block === blocked) return
    blocked = block
    desktop.keepAwake(block)
  }
  set(shouldBlock())
  const timer = setInterval(() => set(shouldBlock()), 5000)
  return () => {
    clearInterval(timer)
    set(false)
  }
}

export const desktop: Platform = {
  name: 'desktop',
  setup: () => {},
  tvAddress: async () => (await bridge()?.address()) ?? null,
  blockScreensaverWhile,
  // Back is Escape here: leaving on it would surprise. The window closes the app.
  exit: () => {},
  hostingRoom: (room) => bridge()?.setRoom(room)
}
