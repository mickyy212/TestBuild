// The only bridge between the chat page and the desktop app.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aero', {
  notify: (kind, from, text) => ipcRenderer.send('aero:notify', { kind, from, text }),
  unread: count => ipcRenderer.send('aero:unread', count),
  retry: () => ipcRenderer.send('aero:retry'),
  idleSeconds: () => ipcRenderer.invoke('aero:idle'),
  screenSources: () => ipcRenderer.invoke('aero:sources'),
  screenSound: true, // this app can share the computer's sound too
  pickScreen: (id, sound) => ipcRenderer.invoke('aero:pick', id, !!sound),
});
