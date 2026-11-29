/**
 * Chromium 87 (webOS 22) has no `AbortSignal.timeout`. The Spotify SDK then
 * falls back to its own signal object, which native `fetch` rejects, so its
 * license URL lookup never runs and playback fails with "License URL
 * endpoint responded with invalid response".
 *
 * The SDK runs in an `sdk.scdn.co` iframe. A webOS app page (file://) may
 * reach into cross-origin frames, so this adds the method to the frame's
 * window as soon as its document exists, before the SDK script has loaded.
 */

type FrameWindow = Window & { AbortSignal: typeof AbortSignal }

const WATCH_MS = 15_000

function addTimeout(win: FrameWindow) {
  const Signal = win.AbortSignal as typeof AbortSignal & {
    timeout?: (ms: number) => AbortSignal
  }
  if (!Signal || typeof Signal.timeout === 'function') return
  Signal.timeout = (ms: number) => {
    const controller = new (
      win as unknown as typeof globalThis
    ).AbortController()
    win.setTimeout(() => controller.abort(), ms)
    return controller.signal
  }
}

function watchFrame(frame: HTMLIFrameElement) {
  const started = Date.now()
  const timer = setInterval(() => {
    try {
      const win = frame.contentWindow as FrameWindow | null
      if (win && win.location.href.startsWith('https://sdk.scdn.co/')) {
        addTimeout(win)
        clearInterval(timer)
        return
      }
    } catch {
      // Not reachable (a normal browser): nothing to do.
      clearInterval(timer)
      return
    }
    if (Date.now() - started > WATCH_MS) clearInterval(timer)
  }, 2)
}

export function installSpotifyFrameShim() {
  // Older engines (Tizen 3's Chromium 47) have no AbortSignal at all; their
  // fetch ignores the SDK's own signal object, so the SDK works there as is.
  if (typeof AbortSignal === 'undefined') return
  if (typeof (AbortSignal as { timeout?: unknown }).timeout === 'function')
    return
  new MutationObserver((records) => {
    for (const record of records) {
      // Indexed: NodeList.forEach needs Chromium 51.
      for (let i = 0; i < record.addedNodes.length; i++) {
        const node = record.addedNodes[i]
        // The SDK may set the frame's src after adding it.
        if (node instanceof HTMLIFrameElement) watchFrame(node)
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true })
}
