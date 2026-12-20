/* BlueRetroTC: one Bluetooth operation sequence at a time.
 * Chrome rejects a GATT read/write while another is still in flight on the same connection
 * ("GATT operation already in progress"). Pages that poll (tester, signal strength) and pages
 * that load on open (trigger settings) run their adapter traffic through this queue, so
 * leaving one page for another never collides with a read that hasn't finished yet. */
let tail: Promise<unknown> = Promise.resolve();

export const withGatt = <T>(fn: () => Promise<T>): Promise<T> => {
	const run = tail.then(fn, fn);
	tail = run.catch(() => {});
	return run;
};
