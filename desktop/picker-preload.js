const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('picker', {
	onDevices: (fn) => ipcRenderer.on('picker:devices', (_e, list) => fn(list)),
	choose: (id) => ipcRenderer.send('picker:choose', id),
	cancel: () => ipcRenderer.send('picker:cancel')
});
