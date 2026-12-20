/* Click areas for the console controller pictures.
 *
 * Rather than hand-placing an area for every button of every console, each
 * picture is drawn off screen once per button with only that button pressed
 * (or that stick pushed), and whatever changed compared with nothing pressed is
 * that button's area, in the picture's own coordinates.
 */
import { mount, unmount, flushSync } from 'svelte';
import PadView from '$lib/tester/PadView.svelte';
import { emptyState, type LiveState } from '$lib/tester/live';

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Hotspots {
	viewBox: string;
	boxes: Map<number, Box[]>;
}

/* Console-side state with one generic button "pressed" (sticks and triggers pushed fully) */
export const stateFor = (bits: number[], base: LiveState = emptyState(), stickAsButton = false): LiveState => {
	const s: LiveState = {
		...base,
		btns: 0,
		axes: [0, 0, 0, 0, 0, 0],
		axesMax: [100, 100, 100, 100, 100, 100],
		axesMin: [100, 100, 100, 100, 100, 100]
	};
	for (const bit of bits) {
		if (bit < 8 && !stickAsButton) {
			/* PAD_LX_LEFT.. two directions per axis: even = negative (left/down) */
			s.axes[bit >> 1] = bit & 1 ? 100 : -100;
		} else if (bit < 32) {
			s.btns |= 1 << bit;
			if (bit == 24) s.axes[4] = 100; /* PAD_LM: left analog trigger */
			if (bit == 28) s.axes[5] = 100; /* PAD_RM: right analog trigger */
		}
	}
	s.btns >>>= 0;
	return s;
};

const SKIP = new Set(['defs', 'filter', 'mask', 'clippath', 'lineargradient', 'radialgradient', 'pattern']);

const signature = (el: Element) =>
	el.tagName + '|' + Array.from(el.attributes, (a) => `${a.name}=${a.value}`).sort().join('|') + '|' + (el.childElementCount ? '' : el.textContent ?? '');

const shapes = (svg: SVGSVGElement) =>
	Array.from(svg.querySelectorAll('*')).filter((el) => {
		for (let p: Element | null = el; p && p != svg; p = p.parentElement) {
			if (SKIP.has(p.tagName.toLowerCase())) return false;
		}
		return el instanceof SVGGraphicsElement;
	}) as SVGGraphicsElement[];

/* Bounding box of an element in the root svg's coordinates (includes ancestors' transforms) */
const boxIn = (svg: SVGSVGElement, el: SVGGraphicsElement): Box | undefined => {
	let b: DOMRect;
	try {
		b = el.getBBox();
	} catch {
		return undefined;
	}
	if (!b.width && !b.height) return undefined;
	const root = svg.getScreenCTM();
	const own = el.getScreenCTM();
	if (!root || !own) return { x: b.x, y: b.y, w: b.width, h: b.height };
	const m = root.inverse().multiply(own);
	const pts = [
		[b.x, b.y],
		[b.x + b.width, b.y],
		[b.x, b.y + b.height],
		[b.x + b.width, b.y + b.height]
	].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
	const xs = pts.map((p) => p.x);
	const ys = pts.map((p) => p.y);
	return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

/* Photo views swap to a drawing if their photo fails to load, so wait for images first */
const settle = async (host: HTMLElement) => {
	const imgs = Array.from(host.querySelectorAll('image'));
	await Promise.all(
		imgs.map(
			(img) =>
				new Promise<void>((resolve) => {
					const href = img.getAttribute('href') ?? '';
					const probe = new Image();
					const done = () => resolve();
					probe.onload = done;
					probe.onerror = done;
					setTimeout(done, 3000);
					probe.src = href;
				})
		)
	);
	await new Promise((r) => setTimeout(r, 0));
	flushSync();
};

const render = async (host: HTMLElement, props: Record<string, unknown>) => {
	const inst = mount(PadView, { target: host, props: props as any });
	flushSync();
	if (host.querySelector('image')) await settle(host);
	const svg = host.querySelector('svg') as SVGSVGElement | null;
	return { inst, svg };
};

/* Boxes of whatever differs from the nothing-pressed picture */
const diffBoxes = (svg: SVGSVGElement, counts: Map<string, number>) => {
	const left = new Map(counts);
	const found: Box[] = [];
	for (const el of shapes(svg)) {
		const sig = signature(el);
		const n = left.get(sig) ?? 0;
		if (n > 0) {
			left.set(sig, n - 1);
			continue;
		}
		const b = boxIn(svg, el);
		if (b) found.push(b);
	}
	return found;
};

export const probeHotspots = async (view: string, column: string, sixButton: boolean, bits: number[]): Promise<Hotspots | undefined> => {
	if (typeof document == 'undefined') return undefined;
	const host = document.createElement('div');
	host.style.cssText = 'position:absolute;left:-10000px;top:0;width:576px;visibility:hidden;pointer-events:none';
	document.body.appendChild(host);
	try {
		const base = await render(host, { s: stateFor([]), view, column, sixButton });
		if (!base.svg) {
			unmount(base.inst);
			return undefined; /* the generic view is a list, not a picture */
		}
		const viewBox = base.svg.getAttribute('viewBox') ?? '';
		const counts = new Map<string, number>();
		for (const el of shapes(base.svg)) counts.set(signature(el), (counts.get(signature(el)) ?? 0) + 1);
		unmount(base.inst);

		const boxes = new Map<number, Box[]>();
		for (const bit of bits) {
			const found: Box[] = [];
			/* Stick directions: the moved cap (half of it), and any button drawn for that
			 * direction (N64 C-buttons are stick directions on the console side) */
			const variants = bit < 8 ? [false, true] : [false];
			for (const asButton of variants) {
				const r = await render(host, { s: stateFor([bit], undefined, asButton), view, column, sixButton });
				if (r.svg && r.svg.getAttribute('viewBox') == viewBox) {
					const got = diffBoxes(r.svg, counts);
					found.push(...(bit < 8 && !asButton ? got.map((b) => halfToward(b, bit)) : got));
				}
				unmount(r.inst);
			}
			if (found.length) boxes.set(bit, mergeBoxes(dedupe(found)));
		}
		return { viewBox, boxes };
	} finally {
		host.remove();
	}
};

const dedupe = (bs: Box[]) =>
	bs.filter((b, i) => bs.findIndex((o) => Math.abs(o.x - b.x) < 1 && Math.abs(o.y - b.y) < 1 && Math.abs(o.w - b.w) < 1 && Math.abs(o.h - b.h) < 1) == i);

/* A pushed stick's cap overlaps the other directions' caps; keep the half it was pushed toward */
const halfToward = (b: Box, bit: number): Box => {
	const xAxis = ((bit >> 1) & 1) == 0;
	const positive = (bit & 1) == 1; /* right, or up */
	if (xAxis) return positive ? { ...b, x: b.x + b.w / 2, w: b.w / 2 } : { ...b, w: b.w / 2 };
	return positive ? { ...b, h: b.h / 2 } : { ...b, y: b.y + b.h / 2, h: b.h / 2 };
};

/* Drop boxes inside another box of the same button (a glow ring around a fill, a label on a cap) */
const mergeBoxes = (bs: Box[]) =>
	bs.filter(
		(b, i) =>
			!bs.some(
				(o, j) =>
					j != i &&
					o.x <= b.x + 0.5 &&
					o.y <= b.y + 0.5 &&
					o.x + o.w >= b.x + b.w - 0.5 &&
					o.y + o.h >= b.y + b.h - 0.5 &&
					(o.w * o.h > b.w * b.h || j < i)
			)
	);

/* Which button a click at (x, y) means: the smallest area containing it */
export const hitTest = (hs: Hotspots, x: number, y: number, prefer: (bit: number) => boolean): number | undefined => {
	let best: { bit: number; area: number; pref: boolean } | undefined;
	for (const [bit, list] of hs.boxes) {
		for (const b of list) {
			if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
				const area = b.w * b.h;
				const pref = prefer(bit);
				if (!best || (pref && !best.pref) || (pref == best.pref && area < best.area)) best = { bit, area, pref };
			}
		}
	}
	return best?.bit;
};
