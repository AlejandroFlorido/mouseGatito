const { contextBridge, ipcRenderer } = require('electron');
const on = (ch) => (fn) => ipcRenderer.on(ch, (_e, ...a) => fn(...a));
contextBridge.exposeInMainWorld('gatito', {
  getState: () => ipcRenderer.invoke('state'),
  onState: on('state'),
  onInput: on('input'),
  setCat: (id) => ipcRenderer.send('set-cat', String(id)),
  place: (x, y) => ipcRenderer.send('place', Number(x), Number(y)),
  yarn: (what) => ipcRenderer.send('yarn', String(what)),
  onYarn: on('yarn-spin'),
});
