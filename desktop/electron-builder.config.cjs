// Packages the desktop player (run through `scripts/desktop.sh dist`).
//
// It ships castLabs' Electron for Content Security, which the Spotify Web
// Playback SDK needs (Widevine and AAC). On Windows and macOS, Widevine only
// plays production content in a VMP-signed app: castLabs' free EVS service
// signs it when EVS_ACCOUNT_NAME and EVS_PASSWD are set (after
// `python3 -m castlabs_evs.account reauth`). Linux has no VMP.
const { execFileSync } = require('node:child_process')
const electron = require('./node_modules/electron/package.json')
const quefy = require('../package.json')

/**
 * VMP-sign the packaged app in `appOutDir`. macOS needs it before code
 * signing and Windows after (castLabs' EVS wiki): see the hooks below.
 */
function vmpSign({ appOutDir }) {
  if (!process.env.EVS_ACCOUNT_NAME || !process.env.EVS_PASSWD) {
    if (process.env.QUEFY_REQUIRE_VMP)
      throw new Error('VMP signing needs EVS_ACCOUNT_NAME and EVS_PASSWD')
    console.warn(
      '  • VMP signing skipped (no EVS account): Spotify will not play in this build'
    )
    return
  }
  const python = process.platform === 'win32' ? 'python' : 'python3'
  execFileSync(
    python,
    ['-m', 'castlabs_evs.vmp', 'sign-pkg', '--name-hint', 'Quefy', appOutDir],
    {
      stdio: 'inherit',
      env: { ...process.env, EVS_NO_ASK: '1' }
    }
  )
}

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'eu.snoozyman.quefy',
  productName: 'Quefy',
  copyright: 'Quefy contributors',
  // The app follows Quefy's version.
  extraMetadata: { version: quefy.version },
  electronVersion: electron.version,
  electronDownload: {
    mirror: 'https://github.com/castlabs/electron-releases/releases/download/'
  },
  directories: { output: '../dist-desktop', buildResources: 'resources' },
  files: ['dist/**/*', 'package.json'],
  artifactName: 'Quefy-${version}-${os}-${arch}.${ext}',
  linux: {
    target: ['AppImage'],
    category: 'AudioVideo',
    icon: '../public/pwa-512x512.png'
  },
  mac: {
    target: ['dmg', 'zip'],
    category: 'public.app-category.music',
    icon: '../public/pwa-512x512.png',
    // Without an Apple Developer ID (CSC_LINK), sign ad hoc: Apple Silicon
    // runs no unsigned code. Hardened runtime needs a real identity.
    identity: process.env.CSC_LINK ? undefined : '-',
    hardenedRuntime: !!process.env.CSC_LINK
  },
  win: {
    target: ['nsis'],
    icon: '../public/pwa-512x512.png'
  },
  nsis: { oneClick: true, perMachine: false },
  // macOS: before electron-builder code-signs the app.
  afterPack: async (context) => {
    if (context.electronPlatformName === 'darwin') vmpSign(context)
  },
  // Windows: after it edits (and, with a certificate, signs) the .exe.
  afterSign: async (context) => {
    if (context.electronPlatformName === 'win32') vmpSign(context)
  }
}
