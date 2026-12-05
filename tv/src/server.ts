import { ofetch } from 'ofetch'
import { setApiBase } from '~/utils/device'
import { candidateUrls } from './address'
import { discoverServer, isQuefy } from './discover'

const SERVER_KEY = 'quefy-tv-server'

function savedServer(): string {
  try {
    return localStorage.getItem(SERVER_KEY) ?? ''
  } catch {
    return ''
  }
}

function saveServer(base: string) {
  try {
    localStorage.setItem(SERVER_KEY, base)
  } catch {
    // storage unavailable: search again next time
  }
}

export type ServerResult =
  { server: string } | { server: null; subnet: string | null }

/**
 * The Quefy server to use: the one used last time or the one built in
 * (QUEFY_SERVER, optional) while it answers, else one found on the network.
 */
export async function findServer(): Promise<ServerResult> {
  const known = [savedServer(), __QUEFY_SERVER__].filter(
    (s, i, all) => s && all.indexOf(s) === i
  )
  for (const base of known) {
    if (await isQuefy(base, 3000)) {
      saveServer(base)
      return { server: base }
    }
  }
  return searchNetwork()
}

/** Search the TV's network once, remembering a server it finds. */
export async function searchNetwork(): Promise<ServerResult> {
  const { server, subnet } = await discoverServer()
  if (!server) return { server: null, subnet }
  saveServer(server)
  return { server }
}

/**
 * The Quefy server at an address typed on the TV, remembered for next time,
 * or null when none of its forms answers as Quefy.
 */
export async function serverAt(input: string): Promise<string | null> {
  for (const base of candidateUrls(input)) {
    if (await isQuefy(base, 10_000)) {
      saveServer(base)
      return base
    }
  }
  return null
}

let current = ''

/** The server the app talks to (set by `useServer`). */
export function currentServer(): string {
  return current
}

/**
 * Point the reused web-app code at the server: `$fetch` (a global in Nuxt)
 * and the URLs the composables build themselves.
 */
export function useServer(base: string) {
  current = base
  setApiBase(base)
  ;(globalThis as { $fetch?: unknown }).$fetch = ofetch.create({
    baseURL: base
  })
}
