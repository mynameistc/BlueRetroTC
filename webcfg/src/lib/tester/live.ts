/* Live port state from BlueRetroTC firmware (config command 0xC2).
 * Must match struct tc_live in main/adapter/tc_cfg.h.
 */
import { btnList } from '$lib/constants';

export const LIVE_SIZE = 52;
export const cfg_cmd_get_tc_live = 0xc2;

export interface LiveState {
	port: number;
	systemId: number;
	devMode: number;
	connected: boolean;
	btType: number;
	btSubtype: number;
	btns: number;
	axes: number[];
	axesMax: number[];
	axesMin: number[];
}

export const emptyState = (): LiveState => ({
	port: 0,
	systemId: 0,
	devMode: 0,
	connected: false,
	btType: 0xff,
	btSubtype: 0,
	btns: 0,
	axes: [0, 0, 0, 0, 0, 0],
	axesMax: [0, 0, 0, 0, 0, 0],
	axesMin: [0, 0, 0, 0, 0, 0]
});

export const parseLive = (v: DataView): LiveState | undefined => {
	if (v.byteLength < LIVE_SIZE || v.getUint8(0) != 0x54 || v.getUint8(1) != 0x4c || v.getUint8(2) != 1) {
		return undefined;
	}
	const axes = [], axesMax = [], axesMin = [];
	for (let i = 0; i < 6; i++) {
		axes.push(v.getInt16(16 + i * 2, true));
		axesMax.push(v.getInt16(28 + i * 2, true));
		axesMin.push(v.getInt16(40 + i * 2, true));
	}
	return {
		port: v.getUint8(3),
		systemId: v.getUint8(4),
		devMode: v.getUint8(5),
		connected: v.getUint8(6) != 0,
		btType: v.getUint8(7),
		btSubtype: v.getUint8(8),
		btns: v.getUint32(12, true),
		axes,
		axesMax,
		axesMin
	};
};

/* Generic button bits (PAD_*) */
export const B = {
	LX_LEFT: 0, LX_RIGHT: 1, LY_DOWN: 2, LY_UP: 3,
	RX_LEFT: 4, RX_RIGHT: 5, RY_DOWN: 6, RY_UP: 7,
	LD_LEFT: 8, LD_RIGHT: 9, LD_DOWN: 10, LD_UP: 11,
	RD_LEFT: 12, RD_RIGHT: 13, RD_DOWN: 14, RD_UP: 15,
	RB_LEFT: 16, RB_RIGHT: 17, RB_DOWN: 18, RB_UP: 19,
	MM: 20, MS: 21, MT: 22, MQ: 23,
	LM: 24, LS: 25, LT: 26, LJ: 27,
	RM: 28, RS: 29, RT: 30, RJ: 31
};

export const pressed = (s: LiveState, ...bits: number[]) => bits.some((b) => ((s.btns >>> b) & 1) == 1);

/* Axis as -1..1 (sticks) or 0..1 (triggers), using the console's own reach */
export const norm = (s: LiveState, i: number) => {
	const v = s.axes[i];
	if (v >= 0) return s.axesMax[i] ? Math.min(1, v / s.axesMax[i]) : 0;
	return s.axesMin[i] ? Math.max(-1, v / s.axesMin[i]) : 0;
};

/* WIRED_* ids from main/adapter/adapter.h, with the btnList column that labels them */
export const systems: Record<number, { name: string; column: string; view?: string }> = {
	1: { name: 'NeoGeo / Parallel 1P', column: 'NeoGeo (Parallel 1P)' },
	2: { name: 'Atari / SMS (Parallel 2P)', column: 'Atari / SMS' },
	3: { name: 'NES', column: 'NES' },
	4: { name: 'PC Engine / TurboGrafx-16', column: 'PCE', view: 'pce' },
	5: { name: 'Mega Drive / Genesis', column: 'MD / Genesis' },
	6: { name: 'SNES', column: 'SNES' },
	7: { name: 'CD-i', column: 'CD-i' },
	9: { name: '3DO', column: '3DO' },
	10: { name: 'Jaguar', column: 'Jaguar' },
	11: { name: 'PlayStation', column: 'PSX / PS2' },
	12: { name: 'Saturn', column: 'Saturn' },
	13: { name: 'PC-FX', column: 'PC-FX' },
	14: { name: 'JVS (Arcade)', column: 'JVS' },
	15: { name: 'N64', column: 'N64', view: 'n64' },
	16: { name: 'Dreamcast', column: 'Dreamcast', view: 'dc' },
	17: { name: 'PS2', column: 'PSX / PS2' },
	18: { name: 'GameCube', column: 'GameCube', view: 'gc' },
	19: { name: 'Wii extension', column: 'Wii Classic' },
	20: { name: 'Virtual Boy', column: 'VB' },
	21: { name: 'NeoGeo / Parallel 1P (OD)', column: 'NeoGeo (Parallel 1P)' },
	22: { name: 'Atari / SMS (OD)', column: 'Atari / SMS' }
};

/* btnList's header row is a comment; these are its columns in order */
const btnListColumns = [
	'Default', 'Keyboard', 'Mouse', 'PS3', 'PS4 / PS5', 'Wiimote', 'Wiimote + Classic',
	'Wiimote + Classic Pro', 'Wiimote + Nunchuck', 'WiiU / SW 1/2 Pro', 'Switch NES', 'Switch SNES',
	'Switch MD / Genesis', 'Switch N64', 'Switch 2 GC', 'Switch 1/2 Joycon', 'Xbox One S / X|S', 'Steam',
	'8bitdo SN30/SF30', '8bitdo M30', 'Google Stadia', 'Exlene GameCube', 'NeoGeo (Parallel 1P)', 'PCE',
	'PCE 6 btns', 'NES', 'SNES', 'CD-i', 'JVS', '3DO', 'Jaguar', 'Jaguar 6D', 'PC-FX', 'VB', 'N64',
	'GameCube', 'Atari / SMS', 'MD / Genesis', 'Saturn', 'Dreamcast', 'PSX / PS2', 'Wii Classic',
	'Wii Classic Pro'
];

/* What generic bit `bit` is called on this console, '' if unused */
export const labelFor = (column: string, bit: number) => {
	const ci = btnListColumns.indexOf(column);
	if (ci < 0 || !btnList[bit]) return '';
	return (btnList[bit][ci] ?? '').replace(/^\*+/, '');
};

export const controllerName = (s: LiveState) => {
	if (!s.connected) return 'No controller on this port';
	if (s.btType == 3 && s.btSubtype == 7) return 'PS5 DualSense';
	return (
		['Generic HID controller', 'PS3 controller', 'Wii controller', 'PS4 controller', 'Switch controller', 'Switch 2 controller'][
			s.btType
		] ?? 'Controller'
	);
};
