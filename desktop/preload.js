/* The site needs nothing from Node. This tells it it's running in the desktop app, and lets it
 * tell the app when a firmware update is running so the window can't be closed by accident. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('blueretroDesktop', {
	isDesktop: true,
	platform: process.platform,
	setFirmwareUpdating: (on) => ipcRenderer.send('app:firmware-updating', !!on)
});
