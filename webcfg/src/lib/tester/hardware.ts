/* Hardware version and target system from the adapter's firmware name
 * (e.g. "BlueRetro_hw2_gamecube") or, failing that, its version string
 * (BlueRetroTC builds put "hw2 gamecube" there too). */
export const systemNames: Record<string, string> = {
	gamecube: 'GameCube',
	n64: 'N64',
	dreamcast: 'Dreamcast',
	pc_engine: 'PC Engine / TG-16',
	pce: 'PC Engine / TG-16',
	universal: 'Universal',
	parallel_1p: 'Parallel 1P',
	parallel_2p: 'Parallel 2P',
	nes: 'NES',
	snes: 'SNES',
	genesis: 'Genesis / MD',
	saturn: 'Saturn',
	psx: 'PlayStation',
	ps2: 'PS2',
	jaguar: 'Jaguar',
	'3do': '3DO',
	cdi: 'CD-i',
	pcfx: 'PC-FX',
	jvs: 'JVS',
	vboy: 'Virtual Boy',
	wii_ext: 'Wii extension'
};

export interface HardwareInfo {
	hw?: string; /* "HW1" / "HW2" */
	system?: string;
}

export const hardwareInfo = (appName?: string, appVersion?: string): HardwareInfo => {
	for (const src of [appName, appVersion]) {
		if (!src) continue;
		const m = src.toLowerCase().match(/hw(\d+)[_ ]?([a-z0-9_]+)?/);
		if (m) {
			const sys = m[2]?.replace(/_+$/, '');
			return {
				hw: `HW${m[1]}`,
				system: sys ? (systemNames[sys] ?? sys.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())) : undefined
			};
		}
	}
	return {};
};
