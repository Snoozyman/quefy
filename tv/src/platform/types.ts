/** What the TV app needs from the TV's own APIs. */
export interface Platform {
  name: 'webos' | 'tizen' | 'desktop' | 'browser'
  /** Remote keys to receive (Tizen delivers media keys only when asked). */
  setup(): void
  /** The TV's IPv4 address, for searching its network. */
  tvAddress(): Promise<string | null>
  /**
   * Keep the screensaver off while `shouldBlock()` is true (e.g. while the
   * room plays). Returns a function that hands it back to the TV.
   */
  blockScreensaverWhile(shouldBlock: () => boolean): () => void
  /** Leave the app. */
  exit(): void
  /**
   * The room this device now plays as host, or null. The desktop player
   * uses it to show the server's room page over the player.
   */
  hostingRoom?(room: HostedRoom | null): void
}

export interface HostedRoom {
  /** The Quefy server's base URL, e.g. http://192.168.1.7:3000. */
  server: string
  roomId: string
  hostToken: string
}
