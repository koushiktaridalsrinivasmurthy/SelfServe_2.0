/*
 * Preload (sandboxed): gives the page exactly two staff actions, nothing else.
 * The page calls window.kiosk.minimize() / window.kiosk.quit() from the hidden staff menu.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kiosk', {
  minimize: () => ipcRenderer.send('kiosk', 'minimize'),
  quit: () => ipcRenderer.send('kiosk', 'quit'),
});
