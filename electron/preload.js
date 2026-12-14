'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('igDesktop', {
  isDesktop: true,
  info: () => ipcRenderer.invoke('ig:info'),
  refreshSteam: () => ipcRenderer.invoke('ig:steam-refresh'),
  openExternal: (url) => ipcRenderer.invoke('ig:open-external', String(url || ''))
});
