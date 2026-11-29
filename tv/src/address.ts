/**
 * Turns what someone typed on the TV (`quefy.example.com`,
 * `192.168.1.7:3000`, `https://quefy.example.com/app`) into the server
 * origins to try, most likely first. Without a scheme, a domain is tried
 * over HTTPS and then HTTP; an IP address, `localhost` or a name with a port
 * over HTTP only (a LAN server rarely has a certificate the TV trusts).
 */
export function candidateUrls(input: string): string[] {
  const text = input.trim().replace(/\s+/g, '')
  if (!text) return []

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text)
  let url: URL
  try {
    url = new URL(withScheme ? text : `http://${text}`)
  } catch {
    return []
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return []
  if (!url.hostname) return []
  if (withScheme) return [url.origin]

  const host = url.hostname
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')
  const local = isIp || host === 'localhost' || !host.includes('.')
  if (local || url.port) return [url.origin]
  return [`https://${url.host}`, `http://${url.host}`]
}

/** `http://192.168.1.7:3000` → `192.168.1.7:3000`, for display. */
export function shortServer(origin: string): string {
  return origin.replace(/^https?:\/\//, '')
}
