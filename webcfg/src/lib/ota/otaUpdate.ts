/* Firmware update over BLE.
 *
 * Fast path (BlueRetroTC firmware with command 0xC4): the image is sent as streamed writes
 * (no per-chunk acknowledgement) and the adapter's byte count is checked every SYNC_EVERY
 * chunks. Any disagreement aborts and the update is redone the stock way.
 * Compatible path (stock firmware): one acknowledged write per chunk, as upstream does.
 */
export const OTA_START = 0xa5;
export const OTA_END = 0x5a;
export const OTA_ABORT = 0xde;
export const OTA_STATUS = 0xc4;
export const SYNC_EVERY = 32;

export interface Chrc {
	writeValue(v: BufferSource): Promise<void>;
	writeValueWithoutResponse?(v: BufferSource): Promise<void>;
	readValue(): Promise<DataView>;
	properties?: { writeWithoutResponse?: boolean };
}

export interface OtaHooks {
	onProgress?(percent: number): void;
	onSpeed?(kbPerSec: number): void;
	onMode?(mode: 'fast' | 'compatible'): void;
	onFallback?(reason: string): void;
	isCanceled?(): boolean;
}

export class OtaCancelled extends Error {
	constructor() {
		super('Cancelled');
	}
}

export const readOtaStatus = async (cmd: Chrc) => {
	await cmd.writeValue(new Uint8Array([OTA_STATUS]));
	const v = await cmd.readValue();
	if (v.byteLength < 12 || v.getUint8(0) != 0x54 || v.getUint8(1) != 0x4f || v.getUint8(2) != 1) return undefined;
	return { active: v.getUint8(3) == 1, error: v.getUint8(4) == 1, received: v.getUint32(8, true) };
};

const startCmd = (size: number) =>
	new Uint8Array([OTA_START, size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >>> 24) & 0xff]);

export const otaUpdate = async (
	cmd: Chrc,
	data: Chrc,
	image: ArrayBuffer,
	chunk: number,
	hooks: OtaHooks = {},
	now: () => number = () => performance.now()
): Promise<'fast' | 'compatible'> => {
	const canceled = () => hooks.isCanceled?.() ?? false;
	const speed = (t0: number, sent: number) => {
		const s = (now() - t0) / 1000;
		if (s > 0.5) hooks.onSpeed?.(Math.round(sent / 1024 / s));
	};
	const abort = () => cmd.writeValue(new Uint8Array([OTA_ABORT])).catch(() => {});

	let fast = false;
	try {
		fast = !!(await readOtaStatus(cmd)) && !!data.properties?.writeWithoutResponse && !!data.writeValueWithoutResponse;
	} catch {
		fast = false;
	}

	if (fast) {
		hooks.onMode?.('fast');
		try {
			/* The adapter erases flash for the image before it answers "start" */
			await cmd.writeValue(startCmd(image.byteLength));
			const t0 = now();
			let chunks = 0;
			for (let offset = 0; offset < image.byteLength; offset += chunk) {
				if (canceled()) throw new OtaCancelled();
				const size = Math.min(chunk, image.byteLength - offset);
				await data.writeValueWithoutResponse!(new DataView(image, offset, size));
				chunks++;
				const sent = offset + size;
				hooks.onProgress?.(Math.round((sent / image.byteLength) * 100));
				if (chunks % SYNC_EVERY == 0 || sent == image.byteLength) {
					const st = await readOtaStatus(cmd);
					if (!st || st.error || st.received != sent) {
						throw new Error(
							`adapter has ${st?.received ?? '?'} of ${sent} bytes${st?.error ? ', flash write error' : ''}`
						);
					}
					speed(t0, sent);
				}
			}
			await cmd.writeValue(new Uint8Array([OTA_END]));
			return 'fast';
		} catch (e) {
			if (e instanceof OtaCancelled) {
				await abort();
				throw e;
			}
			await abort();
			hooks.onFallback?.(e instanceof Error ? e.message : String(e));
		}
	}

	hooks.onMode?.('compatible');
	hooks.onProgress?.(0);
	try {
		/* Stock firmware ignores the size; BlueRetroTC erases only what's needed */
		await cmd.writeValue(startCmd(image.byteLength));
		const t0 = now();
		for (let offset = 0; offset < image.byteLength; offset += chunk) {
			if (canceled()) throw new OtaCancelled();
			const size = Math.min(chunk, image.byteLength - offset);
			await data.writeValue(new DataView(image, offset, size));
			hooks.onProgress?.(Math.round(((offset + size) / image.byteLength) * 100));
			if ((offset / chunk) % SYNC_EVERY == 0) speed(t0, offset + size);
		}
		await cmd.writeValue(new Uint8Array([OTA_END]));
		return 'compatible';
	} catch (e) {
		await abort();
		throw e;
	}
};
