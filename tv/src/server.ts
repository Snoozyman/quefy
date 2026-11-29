import { ofetch } from 'ofetch'
import { setApiBase } from '~/utils/device'

const SERVER_KEY = 'quefy-tv-server'

/** The Quefy server: a saved override, else the one built in. */
export function serverUrl(): string {
  try {
    const saved = localStorage.getItem(SERVER_KEY)
    if (saved) return saved
  } catch {
    // storage unavailable: use the built-in server
  }
  return __QUEFY_SERVER__
}

/**
 * Point the reused web-app code at the server: `$fetch` (a global in Nuxt)
 * and the URLs the composables build themselves.
 */
export function useServer(base: string) {
  setApiBase(base)
  ;(globalThis as { $fetch?: unknown }).$fetch = ofetch.create({
    baseURL: base
  })
}
