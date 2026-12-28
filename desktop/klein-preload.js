const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('klein', { daten: () => ipcRenderer.invoke('klein-daten'), ende: (v) => ipcRenderer.send('klein-ende', v) });
