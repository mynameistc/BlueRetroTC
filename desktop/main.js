/*
 * BlueRetroTC Config: the webcfg site in its own window, with Electron's built-in Chromium
 * doing Web Bluetooth, so no browser, flags or browser quirks are involved.
 */
const { app, BrowserWindow, protocol, net, shell, ipcMain, Menu, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const SCHEME = 'app';
const HOST = 'blueretrotc';
const START_URL = `${SCHEME}://${HOST}/`;

/* Web Bluetooth needs a secure context; a privileged custom scheme gives one */
protocol.registerSchemesAsPrivileged([
	{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

/* Linux keeps Web Bluetooth behind a flag; Windows and macOS have it on */
if (process.platform === 'linux') {
	app.commandLine.appendSwitch('enable-experimental-web-platform-features');
}

/* Packaged: resources/site. From a checkout: ../webcfg/build (run `npm run site` first). */
const siteRoot = app.isPackaged
	? path.join(process.resourcesPath, 'site')
	: path.join(__dirname, '..', 'webcfg', 'build');

const serveSite = () => {
	protocol.handle(SCHEME, async (request) => {
		const url = new URL(request.url);
		let rel = decodeURIComponent(url.pathname);
		let file = path.normalize(path.join(siteRoot, rel));
		/* Never serve anything outside the site folder */
		if (!file.startsWith(siteRoot)) {
			return new Response('Not found', { status: 404 });
		}
		const candidates = [file, `${file}.html`, path.join(file, 'index.html')];
		const hit = candidates.find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
		/* The site is a single-page app: unknown paths get its fallback page */
		const target = hit ?? path.join(siteRoot, '404.html');
		const res = await net.fetch(pathToFileURL(target).toString());
		return new Response(res.body, { status: 200, headers: res.headers });
	});
};

/* ---- Bluetooth device picker ----
 * When the site calls navigator.bluetooth.requestDevice(), Electron emits
 * 'select-bluetooth-device' (repeatedly, as the scan finds devices) and leaves the
 * choice to the app. We show a small picker window and pass the choice back.
 */
let pickerWin = null;
let pickerCallback = null;
let lastDevices = [];
let mainWin = null;
let smokeCloseBlocked = false;
let firmwareUpdating = false;
ipcMain.on('app:firmware-updating', (_e, on) => {
	firmwareUpdating = !!on;
	appLog(`firmware update ${firmwareUpdating ? 'started: closing is blocked' : 'finished'}`);
});

/* Mirror app-side Bluetooth events into the page's console (F12), next to the site's own logs */
const appLog = (msg) => {
	console.log(msg);
	if (mainWin && !mainWin.isDestroyed()) {
		mainWin.webContents.executeJavaScript(`console.log(${JSON.stringify('[app] ' + msg)})`).catch(() => {});
	}
};

const finishPick = (deviceId) => {
	appLog(deviceId ? `picker: connecting to ${deviceId}` : 'picker: cancelled');
	const cb = pickerCallback;
	pickerCallback = null;
	lastDevices = [];
	if (pickerWin && !pickerWin.isDestroyed()) pickerWin.close();
	pickerWin = null;
	if (cb) cb(deviceId || '');
};

const openPicker = (parent) => {
	if (pickerWin && !pickerWin.isDestroyed()) return;
	pickerWin = new BrowserWindow({
		parent,
		modal: true,
		width: 420,
		height: 360,
		resizable: false,
		minimizable: false,
		maximizable: false,
		title: 'Choose your BlueRetro adapter',
		backgroundColor: '#1e2433',
		autoHideMenuBar: true,
		webPreferences: {
			preload: path.join(__dirname, 'picker-preload.js'),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});
	pickerWin.loadFile(path.join(__dirname, 'picker.html'));
	pickerWin.webContents.on('did-finish-load', () => {
		pickerWin?.webContents.send('picker:devices', lastDevices);
	});
	/* Closing the window is a cancel */
	pickerWin.on('closed', () => {
		pickerWin = null;
		if (pickerCallback) finishPick('');
	});
};

ipcMain.on('picker:choose', (_e, deviceId) => finishPick(deviceId));
ipcMain.on('picker:cancel', () => finishPick(''));

const createWindow = () => {
	const win = new BrowserWindow({
		width: 1280,
		height: 860,
		minWidth: 800,
		minHeight: 600,
		title: 'BlueRetroTC Config',
		backgroundColor: '#1e2433',
		icon: path.join(__dirname, 'icons', 'icon.png'),
		autoHideMenuBar: true,
		webPreferences: {
			preload: path.join(__dirname, 'preload.js'),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});

	win.webContents.on('select-bluetooth-device', (event, deviceList, callback) => {
		event.preventDefault();
		const isNewRequest = pickerCallback !== callback;
		pickerCallback = callback;
		lastDevices = deviceList.map((d) => ({ id: d.deviceId, name: d.deviceName || 'Unnamed device' }));
		if (isNewRequest && !pickerWin) appLog('picker: scan started');
		if (isNewRequest) openPicker(win);
		pickerWin?.webContents.send('picker:devices', lastDevices);
	});

	/* Some Windows setups ask to confirm pairing; BlueRetro uses "just works" pairing */
	win.webContents.session.setBluetoothPairingHandler((details, callback) => {
		appLog(`pairing requested: ${details.pairingKind} for ${details.deviceId}`);
		if (details.pairingKind === 'confirm') {
			callback({ confirmed: true });
		} else {
			callback({ confirmed: false });
		}
	});

	/* Links to GitHub, Discord, Wikimedia etc. open in the normal browser */
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (/^https?:\/\//.test(url)) shell.openExternal(url);
		return { action: 'deny' };
	});
	win.webContents.on('will-navigate', (event, url) => {
		if (!url.startsWith(`${SCHEME}://`)) {
			event.preventDefault();
			if (/^https?:\/\//.test(url)) shell.openExternal(url);
		}
	});

	/* Closing the window during a firmware update: ask first, "Keep updating" is the default.
	 * The site reports updates directly (setFirmwareUpdating), so this doesn't depend on
	 * Chromium's beforeunload rules. */
	const confirmCloseDuringUpdate = () => {
		if (process.env.BRTC_SMOKE_TEST) {
			appLog('close blocked: firmware update in progress (self-test kept updating)');
			smokeCloseBlocked = true;
			return false;
		}
		const choice = dialog.showMessageBoxSync(win, {
			type: 'warning',
			buttons: ['Keep updating', 'Close anyway'],
			defaultId: 0,
			cancelId: 0,
			title: 'Firmware update in progress',
			message: 'A firmware update is still being written to the adapter.',
			detail: 'If you close now, the update stops and the adapter stays on its previous firmware. You can run the update again afterwards.'
		});
		return choice === 1;
	};
	win.on('close', (event) => {
		if (!firmwareUpdating) return;
		if (confirmCloseDuringUpdate()) {
			firmwareUpdating = false; /* let the page's own block through too */
		} else {
			event.preventDefault();
		}
	});

	/* Backup for reloads and anything else the page blocks via beforeunload */
	win.webContents.on('will-prevent-unload', (event) => {
		if (!firmwareUpdating) {
			event.preventDefault(); /* our close handler already confirmed */
			return;
		}
		if (confirmCloseDuringUpdate()) {
			firmwareUpdating = false;
			event.preventDefault(); /* ignore the page's block and close */
		}
	});

	win.loadURL(START_URL);
	mainWin = win;
	return win;
};

/* Keep the usual shortcuts (copy/paste, reload, dev tools) without showing a menu bar */
const buildMenu = () => {
	Menu.setApplicationMenu(
		Menu.buildFromTemplate([
			{ role: 'editMenu' },
			{
				label: 'View',
				submenu: [
					{ role: 'reload' },
					{ role: 'forceReload' },
					{ role: 'toggleDevTools' },
					{
						label: 'Developer Tools (F12)',
						accelerator: 'F12',
						click: (_item, w) => w?.webContents.toggleDevTools()
					},
					{ type: 'separator' },
					{ role: 'resetZoom' },
					{ role: 'zoomIn' },
					{ role: 'zoomOut' },
					{ type: 'separator' },
					{ role: 'togglefullscreen' }
				]
			}
		])
	);
};

app.whenReady().then(() => {
	if (!fs.existsSync(path.join(siteRoot, '404.html'))) {
		console.error(`Site not found at ${siteRoot}. Run "npm run site" first.`);
	}
	serveSite();
	buildMenu();
	const win = createWindow();
	if (process.env.BRTC_SMOKE_TEST) smokeTest(win, process.env.BRTC_SMOKE_TEST);
	app.on('activate', () => {
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});

/* BRTC_SMOKE_TEST=<folder>: load pages, show the picker with fake devices, save screenshots, exit.
 * Used to check the app on machines without Bluetooth. */
async function smokeTest(win, outDir) {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const shot = async (w, name) => fs.writeFileSync(path.join(outDir, name), (await w.webContents.capturePage()).toPNG());
	fs.mkdirSync(outDir, { recursive: true });
	const log = [];
	try {
		await new Promise((r) => win.webContents.once('did-finish-load', r));
		await wait(1500);
		await shot(win, 'home.png');
		for (const [name, url] of [
			['tester-gc.png', 'controller/tester?demo&view=gc'],
			['triggers.png', 'controller/triggers'],
			['presets.png', 'controller/presets']
		]) {
			await win.loadURL(START_URL + url);
			await wait(2000);
			await shot(win, name);
		}
		/* Navigation lock: start a demo update, try to leave via the menu, check we stayed */
		await win.loadURL(START_URL + 'system/update?demo');
		await wait(1500);
		/* Script click, no user gesture: proves the app blocks closing without relying on beforeunload */
		await win.webContents.executeJavaScript("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Simulate update')).click()");
		await wait(1500);
		await win.webContents.executeJavaScript("document.querySelector('a[href$=\"/controller/global\"]').click()");
		await wait(1000);
		log.push('during update, still on: ' + new URL(win.webContents.getURL()).pathname);
		win.close();
		await wait(1000);
		log.push('close during update: ' + (win.isDestroyed() ? 'WINDOW CLOSED' : smokeCloseBlocked ? 'blocked, window still open' : 'not blocked?'));
		await shot(win, 'update-locked.png');
		await wait(9000);
		await win.webContents.executeJavaScript("document.querySelector('a[href$=\"/controller/global\"]').click()");
		await wait(1000);
		log.push('after update, now on: ' + new URL(win.webContents.getURL()).pathname);

		log.push('title: ' + win.getTitle());
		log.push('secure: ' + (await win.webContents.executeJavaScript('window.isSecureContext')));
		log.push('bluetooth api: ' + (await win.webContents.executeJavaScript("typeof navigator.bluetooth")));
		log.push('desktop flag: ' + (await win.webContents.executeJavaScript('JSON.stringify(window.blueretroDesktop)')));
		/* Picker with fake scan results, then choose the second one */
		const chosen = new Promise((r) => (pickerCallback = r));
		lastDevices = [];
		openPicker(win);
		await wait(800);
		pickerWin.webContents.send('picker:devices', [{ id: 'AA:BB:CC:00:00:01', name: 'BlueRetro_GC' }]);
		await wait(400);
		lastDevices = [
			{ id: 'AA:BB:CC:00:00:01', name: 'BlueRetro_GC' },
			{ id: 'AA:BB:CC:00:00:02', name: 'BlueRetro_N64' }
		];
		pickerWin.webContents.send('picker:devices', lastDevices);
		await wait(400);
		await shot(pickerWin, 'picker.png');
		await pickerWin.webContents.executeJavaScript("document.querySelectorAll('li')[1].click(); document.getElementById('connect').click();");
		log.push('picker chose: ' + (await Promise.race([chosen, wait(3000).then(() => 'TIMEOUT')])));
	} catch (e) {
		log.push('ERROR ' + (e && e.stack ? e.stack : e));
	}
	fs.writeFileSync(path.join(outDir, 'log.txt'), log.join('\n') + '\n');
	app.exit(0);
}

app.on('window-all-closed', () => {
	if (process.platform !== 'darwin') app.quit();
});
