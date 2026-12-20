/* Button mapping model for the visual mapping page.
 *
 * The adapter stores, per Bluetooth input, a list of entries "controller button
 * src -> console button dst on port dstId" (struct map_cfg). Its default is one
 * entry per generic button with src == dst (KBM_MAX of them), followed by the
 * system shortcut combos (dst >= CB_BASE_1). This page edits only the regular
 * entries for the input's own port and leaves every other entry as it was.
 */

export const KBM_MAX = 115; /* main/adapter/adapter.h */
export const CB_BASE = 118; /* BR_COMBO_BASE_1: shortcut combos live at and above this */

export interface MapEntry {
	src: number;
	dst: number;
	dstId: number;
	max: number;
	threshold: number;
	deadzone: number;
	turbo: number;
	scaling: number;
	diagonal: number;
}

export const newEntry = (src: number, dst: number, dstId: number): MapEntry => ({
	src,
	dst,
	dstId,
	max: 100,
	threshold: 50,
	deadzone: 135,
	turbo: 0,
	scaling: 0,
	diagonal: 0
});

export const isDefaultParams = (e: MapEntry) =>
	e.max == 100 && e.threshold == 50 && e.deadzone == 135 && e.turbo == 0 && e.scaling == 0 && e.diagonal == 0;

/* Bytes as read from the input config characteristic (3-byte header, 8 per entry) */
export const parseConfig = (config: Uint8Array): MapEntry[] => {
	const n = config[2];
	const out: MapEntry[] = [];
	let o = 3;
	for (let i = 0; i < n && o + 8 <= config.length; i++, o += 8) {
		out.push({
			src: config[o],
			dst: config[o + 1],
			dstId: config[o + 2],
			max: config[o + 3],
			threshold: config[o + 4],
			deadzone: config[o + 5],
			turbo: config[o + 6],
			scaling: config[o + 7] & 0x0f,
			diagonal: config[o + 7] >> 4
		});
	}
	return out;
};

export const serializeConfig = (entries: MapEntry[]): Uint8Array => {
	const config = new Uint8Array(entries.length * 8 + 3);
	config[2] = entries.length;
	let o = 3;
	for (const e of entries) {
		config[o++] = e.src;
		config[o++] = e.dst;
		config[o++] = e.dstId;
		config[o++] = e.max;
		config[o++] = e.threshold;
		config[o++] = e.deadzone;
		config[o++] = e.turbo;
		config[o++] = (e.scaling & 0x0f) | ((e.diagonal & 0x0f) << 4);
	}
	return config;
};

/* Entries this page manages: regular buttons going to this input's own port */
export const isManaged = (e: MapEntry, port: number) => e.dst < CB_BASE && e.dstId == port;

/* A console button can be fed through more than one generic id (GameCube Z is both
 * "left shoulder" and "right shoulder"); functions below take all of them, primary first. */
export type Group = number[];

const inGroup = (g: Group, dst: number) => g.includes(dst);

export const sourcesOf = (entries: MapEntry[], port: number, g: Group) => [
	...new Set(entries.filter((e) => isManaged(e, port) && inGroup(g, e.dst)).map((e) => e.src))
];

export const destinationsOf = (entries: MapEntry[], port: number, src: number) =>
	entries.filter((e) => isManaged(e, port) && e.src == src).map((e) => e.dst);

/* How an assignment treats the controller button's old job */
export type AssignMode = 'swap' | 'move' | 'both';

/* What assigning controller button `src` to console button `g` would disturb */
export const assignImpact = (entries: MapEntry[], port: number, g: Group, src: number) => ({
	oldSources: sourcesOf(entries, port, g).filter((s) => s != src),
	otherJobs: [...new Set(destinationsOf(entries, port, src).filter((d) => !inGroup(g, d)))]
});

/* Make `src` the only controller button for console button `g`.
 * swap: the buttons that used to do `g` take over src's other jobs.
 * move: src stops doing its other jobs (they may end up with no button).
 * both: src keeps its other jobs too.
 */
export const assign = (entries: MapEntry[], port: number, g: Group, src: number, mode: AssignMode): MapEntry[] => {
	const { oldSources, otherJobs } = assignImpact(entries, port, g, src);
	const kept = entries.find((e) => isManaged(e, port) && inGroup(g, e.dst) && e.src == src);
	let out = entries.filter((e) => !(isManaged(e, port) && inGroup(g, e.dst)));
	if (mode != 'both') {
		out = out.filter((e) => !(isManaged(e, port) && e.src == src && otherJobs.includes(e.dst)));
	}
	if (mode == 'swap') {
		for (const job of otherJobs) {
			for (const s of oldSources) {
				if (!out.some((e) => isManaged(e, port) && e.src == s && e.dst == job)) {
					out.push(newEntry(s, job, port));
				}
			}
		}
	}
	out.push(kept ? { ...kept } : newEntry(src, g[0], port));
	return out;
};

/* Console button with no controller button at all */
export const clearButton = (entries: MapEntry[], port: number, g: Group) =>
	entries.filter((e) => !(isManaged(e, port) && inGroup(g, e.dst)));

/* Put one console button back to its default (each of its generic ids from itself) */
export const resetButton = (entries: MapEntry[], port: number, g: Group) => [
	...clearButton(entries, port, g),
	...g.map((d) => newEntry(d, d, port))
];

/* Everything back to the default 1:1 table; shortcut combos and other-port entries are kept */
export const resetAll = (entries: MapEntry[], port: number) => [
	...Array.from({ length: KBM_MAX }, (_, i) => newEntry(i, i, port)),
	...entries.filter((e) => !isManaged(e, port))
];

export interface Change {
	group: Group;
	sources: number[];
	tuned: boolean;
}

/* Console buttons whose controller buttons or settings differ from the default */
export const changes = (entries: MapEntry[], port: number, groups: Group[]): Change[] =>
	groups
		.map((g) => {
			const feeding = entries.filter((e) => isManaged(e, port) && inGroup(g, e.dst));
			const sources = [...new Set(feeding.map((e) => e.src))];
			const isDefault =
				feeding.length == g.length && g.every((d) => feeding.some((e) => e.dst == d && e.src == d));
			const tuned = feeding.some((e) => !isDefaultParams(e));
			return { group: g, sources, tuned, changed: !isDefault || tuned };
		})
		.filter((c) => c.changed)
		.map(({ group, sources, tuned }) => ({ group, sources, tuned }));
