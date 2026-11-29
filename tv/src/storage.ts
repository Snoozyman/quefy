/** What the TV remembers between launches (all in its own localStorage). */

const ROOM_KEY = 'quefy-tv-room'
const HOSTS_KEY = 'quefy-hosts'
const SPOTIFY_KEY = 'quefy-spotify'

export interface SavedRoom {
  roomId: string
  /** Where phones open Quefy, for the "join" QR code. */
  publicUrl: string
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function savedRoom(): SavedRoom | null {
  return read<SavedRoom>(ROOM_KEY)
}

export function forgetRoom() {
  try {
    localStorage.removeItem(ROOM_KEY)
  } catch {
    // nothing saved then
  }
}

/** Keep what the phone handed over, where the reused composables read it. */
export function saveHandoff(
  room: SavedRoom,
  hostToken: string,
  spotify: {
    accessToken: string
    refreshToken: string
    expiresAt: number
  } | null
) {
  // Only this room's token: the TV hosts one room at a time.
  localStorage.setItem(HOSTS_KEY, JSON.stringify({ [room.roomId]: hostToken }))
  if (spotify) localStorage.setItem(SPOTIFY_KEY, JSON.stringify(spotify))
  localStorage.setItem(ROOM_KEY, JSON.stringify(room))
}
