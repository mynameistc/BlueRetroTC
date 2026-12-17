/* The site needs nothing from Node; this only tells it it's running in the desktop app. */
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('blueretroDesktop', { isDesktop: true, platform: process.platform });
