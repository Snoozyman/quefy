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
}
