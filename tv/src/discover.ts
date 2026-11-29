import { platform } from './platform'

/**
 * Finds a Quefy server on the TV's network, so the app works without a
 * server built in: ask the TV for its address, then try every host of
 * its /24 subnet on Quefy's usual ports for `/api/health`.
 */

/** Ports a Quefy server usually listens on: the default, then plain HTTP. */
const PORTS = [3000, 80]
const PROBE_TIMEOUT_MS = 1500
const CONCURRENCY = 48

/** Whether a Quefy server answers at `base` (e.g. http://192.168.1.7:3000). */
export async function isQuefy(
  base: string,
  timeoutMs = PROBE_TIMEOUT_MS
): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${base}/api/health`, { signal: controller.signal })
    if (!res.ok) return false
    const body = (await res.json()) as { app?: string }
    return body.app === 'quefy'
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

function originFor(host: string, port: number) {
  return port === 80 ? `http://${host}` : `http://${host}:${port}`
}

/**
 * The first Quefy server in the TV's /24 subnet, or null. Hosts closest to
 * the TV's own address are tried first.
 */
export async function discoverServer(): Promise<{
  server: string | null
  subnet: string | null
}> {
  const ip = await platform.tvAddress()
  if (!ip) return { server: null, subnet: null }
  const parts = ip.split('.')
  const prefix = parts.slice(0, 3).join('.')
  const own = Number(parts[3])

  const hosts: number[] = []
  for (let n = 1; n <= 254; n++) if (n !== own) hosts.push(n)
  hosts.sort((a, b) => Math.abs(a - own) - Math.abs(b - own))
  const candidates = PORTS.flatMap((port) =>
    hosts.map((n) => originFor(`${prefix}.${n}`, port))
  )

  let found: string | null = null
  let next = 0
  async function worker() {
    while (!found && next < candidates.length) {
      const base = candidates[next++]!
      if (await isQuefy(base)) found ??= base
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  return { server: found, subnet: `${prefix}.0/24` }
}
