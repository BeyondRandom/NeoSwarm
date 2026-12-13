const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('neo', {
  settings: () => ipcRenderer.invoke('neo:settings'),
  save: prefs => ipcRenderer.invoke('neo:save', prefs),
  solar: place => ipcRenderer.invoke('neo:solar', place),
  projects: () => ipcRenderer.invoke('neo:projects'),
  activity: id => ipcRenderer.invoke('neo:activity', id),
  logs: id => ipcRenderer.invoke('neo:logs', id),
  artifact: (id, relative) => ipcRenderer.invoke('neo:artifact', id, relative)
});
