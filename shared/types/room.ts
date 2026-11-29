export interface SongData {
  id: string
  source: 'youtube' | 'spotify' | 'soundcloud'
  title: string
  addedBy: string
  addedAt: number
  videoId?: string
  url?: string
  trackUri?: string
  trackUrl?: string
  artists?: string[]
  albumName?: string
  albumImageUrl?: string
  durationMs?: number
}

export interface SearchResult {
  id: string
  title: string
  channel?: string
  duration?: number
  durationString?: string
  thumbnail: string
  source: 'youtube' | 'spotify' | 'soundcloud'
  uri?: string
  artists?: string[]
  albumName?: string
  durationMs?: number
}

/** The device that plays a room's audio, when one was chosen (a TV). */
export interface RoomPlayer {
  /** Random id the device keeps in its own storage. */
  id: string
  /** Shown to the room, e.g. "TV". */
  name: string
}

export interface RoomState {
  id: string
  title: string
  currentSong: SongData | null
  queue: SongData[]
  isPlaying: boolean
  spotifyConnected: boolean
  createdAt: number
  position: number
  /**
   * Which host device plays the audio. Null: whichever host browser has the
   * room open (the default). Set when the room is handed to a TV.
   */
  player: RoomPlayer | null
}
