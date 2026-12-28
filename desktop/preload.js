/* Schmale Brücke zwischen Seite und Programm: nur diese Funktionen, kein Node in der Seite */
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('wkApp', {
  desktop: true, plattform: process.platform, store: !!process.windowsStore,
  datei: () => ipcRenderer.invoke('datei'), start: (n) => ipcRenderer.invoke('start', String(n)), waehlen: () => ipcRenderer.invoke('waehlen'),
  ablegen: (files) => ipcRenderer.invoke('ablegen', [...files].map((f) => { try { return webUtils.getPathForFile(f); } catch { return ''; } }).filter(Boolean)),
  infos: () => ipcRenderer.invoke('infos'), sprache: (l) => ipcRenderer.invoke('sprache', l), schreibtisch: (n) => ipcRenderer.invoke('schreibtisch', String(n)),
  gespeichert: (f) => { ipcRenderer.on('gespeichert', (_, n) => f(n)); },
});
