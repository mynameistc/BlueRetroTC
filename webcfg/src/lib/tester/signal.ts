/* Link signal strength from BlueRetroTC firmware (config command 0xC3).
 * Must match struct tc_rssi in main/adapter/tc_cfg.h.
 */
import { writable } from 'svelte/store';
import { getCharacteristic } from '$lib/utilities/getCharacteristic';
import { withGatt } from '$lib/utilities/gattLock';

export const cfg_cmd_tc_rssi = 0xc3;
const CMD_CHRC = 7;

export interface PortSignal {
	valid: boolean;
	ble: boolean;
	rssi: number;
}
export interface LinkSignal {
	conf?: number; /* config link, dBm */
	ports: PortSignal[];
	at: number;
}

/* Latest reading, shared by the connection box and the tester */
export const linkSignal = writable<LinkSignal | undefined>(undefined);
/* false once we know the adapter's firmware has no signal command */
export const signalSupported = writable<boolean | undefined>(undefined);

const parse = (v: DataView): LinkSignal | undefined => {
	if (v.byteLength < 24 || v.getUint8(0) != 0x54 || v.getUint8(1) != 0x52 || v.getUint8(2) != 1) return undefined;
	const ports: PortSignal[] = [];
	for (let i = 0; i < 4; i++) {
		const o = 8 + i * 4;
		ports.push({ valid: v.getUint8(o) == 1, ble: v.getUint8(o + 1) == 1, rssi: v.getInt8(o + 2) });
	}
	return { conf: v.getUint8(4) == 1 ? v.getInt8(5) : undefined, ports, at: Date.now() };
};

/* Start a measurement round, give the adapter a moment, then read the results */
export const measureSignal = async (chrc: BluetoothRemoteGATTCharacteristic) => {
	const v = await withGatt(async () => {
		await chrc.writeValue(new Uint8Array([cfg_cmd_tc_rssi]));
		await new Promise((r) => setTimeout(r, 250));
		return chrc.readValue();
	});
	const s = parse(v);
	if (s) {
		signalSupported.set(true);
		linkSignal.set(s);
	} else if (v.byteLength <= 4) {
		/* Stock firmware answers an unknown command with its short ABI version reply */
		signalSupported.set(false);
	}
	/* Anything else is a one-off bad read: keep the last good value on screen */
	return s;
};

export const measureSignalOn = async (serv: BluetoothRemoteGATTService) =>
	measureSignal(await getCharacteristic(serv, CMD_CHRC));

/* 0-4 bars. LE links are in dBm. Classic links are dB relative to the radio's
 * "golden range": 0 is solidly in range, negative is that far below it. */
export const bars = (rssi: number | undefined, ble = true) => {
	if (rssi === undefined) return 0;
	if (!ble) return rssi >= 0 ? 4 : rssi >= -5 ? 3 : rssi >= -10 ? 2 : rssi >= -20 ? 1 : 0;
	return rssi >= -60 ? 4 : rssi >= -70 ? 3 : rssi >= -80 ? 2 : rssi >= -90 ? 1 : 0;
};
export const quality = (b: number) => ['Very weak', 'Weak', 'Fair', 'Good', 'Excellent'][b];
export const signalText = (rssi: number | undefined, ble = true) =>
	rssi === undefined ? '…' : ble ? `${rssi} dBm` : rssi >= 0 ? 'in range' : `${rssi} dB below range`;
