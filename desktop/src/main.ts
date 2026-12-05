import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  components,
  ipcMain,
  powerSaveBlocker,
  shell
} from 'electron'

/**
 * The Quefy desktop player: the TV app (tv/) in an Electron window, so a
 * computer can be a room's player like a TV. It runs on castLabs' Electron
 * for Content Security, which installs Google's Widevine CDM at runtime and
 * ships AAC: Spotify's Web Playback SDK needs both.
 */

/**
 * Built files, under the app's folder (desktop/, or the package). Not
 * `__dirname`: the bundler fixes that to the source folder.
 */
const built = (...path: string[]) => join(app.getAppPath(), 'dist', ...path)

/** The TV app is laid out for a 1920×1080 screen; it is scaled to the window. */
const PAGE_WIDTH = 1920
const PAGE_HEIGHT = 1080

/**
 * Spotify treats a user agent naming Electron or the app as an unsupported
 * browser (play clicks turn into "open this link"): keep the Chrome tokens.
 */
const KEPT_UA_TOKENS = /^(Mozilla|AppleWebKit|Chrome|Safari)\//
function chromeUserAgent(ua: string): string {
  return ua
    .split(' ')
    .filter((token) => !token.includes('/') || KEPT_UA_TOKENS.test(token))
    .join(' ')
}

/** This computer's LAN IPv4 address, for finding a server on its network. */
function lanAddress(): string | null {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a!.address)
  const isPrivate = (ip: string) =>
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
  return addresses.find(isPrivate) ?? addresses[0] ?? null
}

let awake: number | undefined
function keepAwake(on: boolean) {
  if (on && awake === undefined) {
    awake = powerSaveBlocker.start('prevent-display-sleep')
  } else if (!on && awake !== undefined) {
    powerSaveBlocker.stop(awake)
    awake = undefined
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    title: 'Quefy',
    backgroundColor: '#0b0b0f',
    autoHideMenuBar: true,
    webPreferences: { preload: built('preload.js') }
  })
  win.setAspectRatio(PAGE_WIDTH / PAGE_HEIGHT)

  const fit = () => {
    const [width = PAGE_WIDTH, height = PAGE_HEIGHT] = win.getContentSize()
    win.webContents.setZoomFactor(
      Math.min(width / PAGE_WIDTH, height / PAGE_HEIGHT)
    )
  }
  win.on('resize', fit)
  win.webContents.on('did-finish-load', fit)

  // The app opens no windows of its own; links go to the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault()
  })

  void win.loadFile(built('app', 'index.html'))
}

app.userAgentFallback = chromeUserAgent(app.userAgentFallback)

ipcMain.handle('quefy:address', () => lanAddress())
ipcMain.on('quefy:keep-awake', (_event, on: unknown) => keepAwake(on === true))

app.on('window-all-closed', () => app.quit())

void app.whenReady().then(async () => {
  // Installs or updates the Widevine CDM before Spotify needs it.
  await components.whenReady()
  createWindow()
})
