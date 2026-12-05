import { ipcRenderer } from 'electron'

/**
 * The server's room page, shown over the player on F2: sign it in as the
 * room's host before its scripts run, the way the web app keeps host tokens
 * (`quefy-hosts` in the server origin's localStorage).
 */
const seed = ipcRenderer.sendSync('quefy:controls-seed') as {
  roomId: string
  hostToken: string
} | null

if (seed) {
  try {
    const hosts = JSON.parse(localStorage.getItem('quefy-hosts') || '{}')
    hosts[seed.roomId] = seed.hostToken
    localStorage.setItem('quefy-hosts', JSON.stringify(hosts))
  } catch {
    // Storage unavailable: the page opens as a guest.
  }
}
