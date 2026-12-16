const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  roam: () => ipcRenderer.send('pet:roam'),
  onAction: (callback) => ipcRenderer.on('pet:action', (_event, action) => callback(action)),
  onWalkDirection: (callback) => ipcRenderer.on('pet:walk-direction', (_event, direction) => callback(direction)),
  worldReady: () => ipcRenderer.send('world:ready'),
  throwTarget: (target) => ipcRenderer.send('world:throw-target', target),
  cancelAim: () => ipcRenderer.send('world:cancel'),
  onWorldAim: (callback) => ipcRenderer.on('world:aim', (_event, aim) => callback(aim)),
  onWorldFly: (callback) => ipcRenderer.on('world:fly', (_event, flight) => callback(flight)),
  landed: (kind) => ipcRenderer.send('world:landed', kind),
  interact: () => ipcRenderer.send('pet:interaction'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (settings) => ipcRenderer.send('settings:update', settings),
  closePanel: () => ipcRenderer.send('panel:close'),
  panelAction: (action) => ipcRenderer.send('panel:action', action),
  onSettings: (callback) => ipcRenderer.on('pet:settings', (_event, settings) => callback(settings)),
  onPanelSettings: (callback) => ipcRenderer.on('panel:settings', (_event, settings) => callback(settings)),
  onPanelActivity: (callback) => ipcRenderer.on('panel:activity', (_event, activity) => callback(activity))
});
