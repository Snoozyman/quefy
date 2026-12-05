import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  components,
  ipcMain,
  powerSaveBlocker,
  shell,
  type WebContents,
  WebContentsView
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

// --- Room controls: the server's room page over the player, on F2 ----------

/** The room the player hosts (sent by the TV app; see platform/types.ts). */
interface HostedRoom {
  server: string
  roomId: string
  hostToken: string
}

const CONTROLS_KEY = 'F2'

let room: HostedRoom | null = null
let controls: WebContentsView | null = null
let controlsShown = false

function isHostedRoom(value: unknown): value is HostedRoom {
  const v = value as Partial<HostedRoom> | null
  return (
    typeof v?.server === 'string' &&
    /^https?:\/\//.test(v.server) &&
    typeof v.roomId === 'string' &&
    typeof v.hostToken === 'string'
  )
}

/** Links off `origin` (or any, without one) open in the browser instead. */
function keepNavigationIn(contents: WebContents, origin: string | null) {
  const inside = (url: string) =>
    origin ? url.startsWith(`${origin}/`) : url.startsWith('file://')
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (inside(url)) return
    event.preventDefault()
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
  })
}

function fitControls(win: BrowserWindow) {
  const [width = PAGE_WIDTH, height = PAGE_HEIGHT] = win.getContentSize()
  controls?.setBounds({ x: 0, y: 0, width, height })
}

function hideControls(win: BrowserWindow) {
  if (!controls || !controlsShown) return
  win.contentView.removeChildView(controls)
  controlsShown = false
  win.webContents.focus()
}

function closeControls(win: BrowserWindow) {
  hideControls(win)
  controls?.webContents.close()
  controls = null
}

/**
 * Show or hide the server's room page, signed in as host. The player keeps
 * playing below it: the room is handed to this computer, so the page is a
 * remote (search, queue, settings) and plays nothing itself.
 */
function toggleControls(win: BrowserWindow) {
  if (controlsShown) return hideControls(win)
  if (!room) return
  if (!controls) {
    const server = room.server.replace(/\/+$/, '')
    controls = new WebContentsView({
      webPreferences: { preload: built('controls-preload.js') }
    })
    controls.setBackgroundColor('#0b0b0f')
    keepNavigationIn(controls.webContents, new URL(server).origin)
    controls.webContents.on('before-input-event', (event, input) =>
      onKey(event, input, win)
    )
    void controls.webContents.loadURL(
      `${server}/app/room/${encodeURIComponent(room.roomId)}`
    )
  }
  win.contentView.addChildView(controls)
  controlsShown = true
  fitControls(win)
  controls.webContents.focus()
}

function onKey(
  event: Electron.Event,
  input: Electron.Input,
  win: BrowserWindow
) {
  if (input.type !== 'keyDown' || input.key !== CONTROLS_KEY) return
  event.preventDefault()
  toggleControls(win)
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
  win.on('resize', () => {
    fit()
    fitControls(win)
  })
  win.webContents.on('did-finish-load', fit)

  // The app opens no windows of its own; links go to the browser.
  keepNavigationIn(win.webContents, null)
  win.webContents.on('before-input-event', (event, input) =>
    onKey(event, input, win)
  )

  ipcMain.on('quefy:room', (_event, value: unknown) => {
    const next = isHostedRoom(value) ? value : null
    const same =
      next &&
      room &&
      next.server === room.server &&
      next.roomId === room.roomId &&
      next.hostToken === room.hostToken
    if (!same) closeControls(win)
    room = next
  })
  // Only the room page shown here gets the host token.
  ipcMain.on('quefy:controls-seed', (event) => {
    event.returnValue =
      room && event.sender === controls?.webContents
        ? { roomId: room.roomId, hostToken: room.hostToken }
        : null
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
