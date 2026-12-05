import { contextBridge, ipcRenderer } from 'electron'

/**
 * What the TV app's desktop platform (tv/src/platform/desktop.ts) reads as
 * `window.quefyDesktop`.
 */
contextBridge.exposeInMainWorld('quefyDesktop', {
  address: (): Promise<string | null> => ipcRenderer.invoke('quefy:address'),
  keepAwake: (on: boolean) => ipcRenderer.send('quefy:keep-awake', on),
  setRoom: (room: unknown) => ipcRenderer.send('quefy:room', room)
})
