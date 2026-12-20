/* Controller-side buttons before mapping (BlueRetroTC config command 0xC5).
 * Must match struct tc_src in main/adapter/tc_cfg.h.
 */
export const cfg_cmd_get_tc_src = 0xc5;
export const SRC_SIZE = 28;

export interface SourceState {
	port: number;
	connected: boolean;
	btType: number;
	btSubtype: number;
	vid: number;
	pid: number;
	pressed: number[]; /* 4 x 32-bit words, bit n = generic button n */
}

export const parseSource = (v: DataView): SourceState | undefined => {
	if (v.byteLength < SRC_SIZE || v.getUint8(0) != 0x54 || v.getUint8(1) != 0x53 || v.getUint8(2) != 1) {
		return undefined;
	}
	return {
		port: v.getUint8(3),
		connected: v.getUint8(4) != 0,
		btType: v.getUint8(5),
		btSubtype: v.getUint8(6),
		vid: v.getUint16(8, true),
		pid: v.getUint16(10, true),
		pressed: [0, 1, 2, 3].map((i) => v.getUint32(12 + i * 4, true))
	};
};

export const isPressed = (s: SourceState, bit: number) => ((s.pressed[bit >> 5] >>> (bit & 31)) & 1) == 1;

export const pressedBits = (s: SourceState) => {
	const out: number[] = [];
	for (let bit = 0; bit < 128; bit++) if (isPressed(s, bit)) out.push(bit);
	return out;
};

/* BT_* types and subtypes from main/adapter/adapter.h -> btnList column (labelName) */
export const controllerColumn = (s: SourceState | undefined): string | undefined => {
	if (!s || !s.connected) return undefined;
	switch (s.btType) {
		case 1:
			return 'PS3';
		case 3:
			return 'PS4 / PS5';
		case 2:
			return (
				{ 1: 'Wiimote + Nunchuck', 2: 'Wiimote + Classic', 3: 'Wiimote + Classic', 4: 'Wiimote + Classic Pro', 5: 'Wiimote + Classic Pro', 6: 'WiiU / SW 1/2 Pro' } as Record<number, string>
			)[s.btSubtype] ?? 'Wiimote';
		case 4:
			return (
				{ 8: 'Switch 1/2 Joycon', 9: 'Switch 1/2 Joycon', 10: 'Switch NES', 11: 'Switch SNES', 12: 'Switch N64', 13: 'Switch MD / Genesis' } as Record<number, string>
			)[s.btSubtype] ?? 'WiiU / SW 1/2 Pro';
		case 5:
			if (s.pid == 0x2073) return 'Switch 2 GC';
			if (s.pid == 0x2066 || s.pid == 0x2067) return 'Switch 1/2 Joycon';
			return 'WiiU / SW 1/2 Pro';
		default:
			return undefined; /* generic HID: could be anything, let the user pick */
	}
};

export const controllerTitle = (s: SourceState | undefined) => {
	if (!s || !s.connected) return 'No controller connected';
	if (s.btType == 3 && s.btSubtype == 7) return 'DualSense';
	if (s.btType == 5 && s.pid == 0x2073) return 'Switch 2 GameCube controller';
	return controllerColumn(s) ?? 'Bluetooth controller';
};
