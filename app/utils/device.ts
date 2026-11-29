const DEVICE_KEY = 'quefy-device-id'

let cached = ''

/**
 * A random id for this browser, kept in localStorage. It tells the room
 * which host device plays the audio (a phone hands that to a TV).
 */
export function getDeviceId(): string {
  if (cached) return cached
  try {
    cached = localStorage.getItem(DEVICE_KEY) ?? ''
    if (!cached) {
      cached = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
      localStorage.setItem(DEVICE_KEY, cached)
    }
  } catch {
    // Storage blocked: an id for this page load still works.
    cached ||= `${Date.now()}-${Math.random().toString(36).slice(2)}`
  }
  return cached
}

/**
 * Base URL of the Quefy server for requests the page builds itself
 * (EventSource, sendBeacon). Empty in the web app (same origin); the TV app,
 * which is served from its own origin, sets it at start.
 */
let apiBase = ''

export function setApiBase(base: string) {
  apiBase = base.replace(/\/+$/, '')
}

export function apiUrl(path: string): string {
  return apiBase + path
}
