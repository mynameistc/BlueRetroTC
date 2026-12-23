<script lang="ts" module>
	/* Bluetooth controller diagrams for the mapping page. A generic body with three
	 * button layouts; only buttons the controller has (a name in its btnList column)
	 * are drawn. Every button is a drop target carrying data-ctrl-bit. */
	export type Family = 'ps' | 'xbox' | 'nintendo';

	interface Target {
		bit: number;
		kind: 'round' | 'arm' | 'pill' | 'trigger' | 'shoulder' | 'tab' | 'dir' | 'cap' | 'pad' | 'square' | 'hitc' | 'hitr';
		/* hit areas over artwork: drawn only when highlighted */
		text?: string;
		x: number;
		y: number;
		w?: number;
		h?: number;
		r?: number;
		rot?: number;
		/* where the console-button tag goes, relative to the button */
		tx: number;
		ty: number;
	}

	const stick = (cx: number, cy: number, first: number, click: number, side: 1 | -1, d = 70, cap: Target['kind'] = 'cap', capR = 38): Target[] => [
		{ bit: click, kind: cap, x: cx, y: cy, r: capR, tx: 0, ty: 0 },
		{ bit: first, kind: 'dir', x: cx - d, y: cy, r: 17, rot: 180, tx: -44, ty: 0 },
		{ bit: first + 1, kind: 'dir', x: cx + d, y: cy, r: 17, rot: 0, tx: 44, ty: 0 },
		{ bit: first + 2, kind: 'dir', x: cx, y: cy + d, r: 17, rot: 90, tx: 0, ty: 36 },
		{ bit: first + 3, kind: 'dir', x: cx, y: cy - d, r: 17, rot: 270, tx: 0, ty: -36 + 0 * side }
	];
	const dpad = (cx: number, cy: number): Target[] => [
		{ bit: 11, kind: 'arm', x: cx, y: cy - 42, w: 38, h: 44, tx: 0, ty: -42 },
		{ bit: 10, kind: 'arm', x: cx, y: cy + 42, w: 38, h: 44, tx: 0, ty: 42 },
		{ bit: 8, kind: 'arm', x: cx - 42, y: cy, w: 44, h: 38, tx: -52, ty: 0 },
		{ bit: 9, kind: 'arm', x: cx + 42, y: cy, w: 44, h: 38, tx: 52, ty: 0 }
	];
	const face = (cx: number, cy: number): Target[] => [
		{ bit: 19, kind: 'round', x: cx, y: cy - 56, r: 29, tx: 0, ty: -48 },
		{ bit: 18, kind: 'round', x: cx, y: cy + 56, r: 29, tx: 0, ty: 48 },
		{ bit: 16, kind: 'round', x: cx - 56, y: cy, r: 29, tx: -40, ty: 40 },
		{ bit: 17, kind: 'round', x: cx + 56, y: cy, r: 29, tx: 40, ty: 40 }
	];
	const shoulders: Target[] = [
		{ bit: 24, kind: 'trigger', x: 260, y: 66, w: 170, h: 52, tx: 0, ty: -42 },
		{ bit: 28, kind: 'trigger', x: 740, y: 66, w: 170, h: 52, tx: 0, ty: -42 },
		{ bit: 25, kind: 'shoulder', x: 260, y: 122, w: 190, h: 36, tx: -128, ty: 0 },
		{ bit: 29, kind: 'shoulder', x: 740, y: 122, w: 190, h: 36, tx: 128, ty: 0 },
		{ bit: 26, kind: 'tab', x: 140, y: 66, w: 52, h: 40, tx: -50, ty: -30 },
		{ bit: 30, kind: 'tab', x: 860, y: 66, w: 52, h: 40, tx: 50, ty: -30 }
	];

	export const layouts: Record<Family, Target[]> = {
		ps: [
			...shoulders,
			...dpad(250, 290),
			...face(750, 290),
			...stick(378, 420, 0, 27, -1),
			...stick(622, 420, 4, 31, 1),
			{ bit: 23, kind: 'pad', x: 500, y: 215, w: 190, h: 96, tx: 0, ty: 0 },
			{ bit: 21, kind: 'pill', x: 360, y: 200, w: 44, h: 22, rot: -60, tx: -14, ty: -36 },
			{ bit: 20, kind: 'pill', x: 640, y: 200, w: 44, h: 22, rot: 60, tx: 14, ty: -36 },
			{ bit: 22, kind: 'round', x: 500, y: 330, r: 20, tx: 0, ty: 36 }
		],
		xbox: [
			...shoulders,
			...stick(255, 285, 0, 27, -1),
			...dpad(380, 420),
			...face(750, 285),
			...stick(622, 420, 4, 31, 1),
			{ bit: 22, kind: 'round', x: 500, y: 190, r: 26, tx: 0, ty: -44 },
			{ bit: 21, kind: 'pill', x: 440, y: 262, w: 40, h: 26, tx: -46, ty: 0 },
			{ bit: 20, kind: 'pill', x: 560, y: 262, w: 40, h: 26, tx: 46, ty: 0 },
			{ bit: 23, kind: 'pill', x: 500, y: 318, w: 36, h: 22, tx: 0, ty: 32 }
		],
		nintendo: [
			...shoulders,
			...stick(255, 285, 0, 27, -1),
			...dpad(380, 420),
			...face(750, 285),
			...stick(622, 420, 4, 31, 1),
			{ bit: 21, kind: 'round', x: 420, y: 215, r: 17, tx: -36, ty: -24 },
			{ bit: 20, kind: 'round', x: 580, y: 215, r: 17, tx: 36, ty: -24 },
			{ bit: 23, kind: 'square', x: 440, y: 295, w: 30, h: 30, tx: -38, ty: 22 },
			{ bit: 22, kind: 'round', x: 560, y: 295, r: 18, tx: 38, ty: 22 }
		]
	};

	/* DualSense drawing (static/tester/dualsense.svg, 297 x 210 mm), positions measured from the file */
	const S = 1000 / 297;
	const m = (v: number) => Math.round(v * S);
	export const dualsenseArt: Target[] = [
		{ bit: 24, kind: 'trigger', x: m(59.1), y: -40, w: m(39), h: 48, tx: 0, ty: -42 },
		{ bit: 28, kind: 'trigger', x: m(237.8), y: -40, w: m(39), h: 48, tx: 0, ty: -42 },
		{ bit: 25, kind: 'hitr', x: m(59.1), y: m(15.6), w: m(39), h: m(14.2), text: 'L1', tx: -m(30), ty: 0 },
		{ bit: 29, kind: 'hitr', x: m(237.8), y: m(15.6), w: m(39), h: m(14.2), text: 'R1', tx: m(30), ty: 0 },
		{ bit: 11, kind: 'hitr', x: m(57.5), y: m(50.4), w: m(18.7), h: m(22.8), tx: 0, ty: -m(16) },
		{ bit: 10, kind: 'hitr', x: m(57.5), y: m(77.3), w: m(18.7), h: m(22.8), tx: 0, ty: m(16) },
		{ bit: 8, kind: 'hitr', x: m(43.5), y: m(63.9), w: m(22.8), h: m(18.7), tx: -m(16), ty: -m(13) },
		{ bit: 9, kind: 'hitr', x: m(71.4), y: m(63.9), w: m(22.8), h: m(18.7), tx: m(18), ty: -m(13) },
		{ bit: 19, kind: 'hitc', x: m(240.3), y: m(42.7), r: m(9.8), tx: 0, ty: -m(14) },
		{ bit: 16, kind: 'hitc', x: m(219.1), y: m(64), r: m(9.8), tx: -m(5), ty: m(14) },
		{ bit: 17, kind: 'hitc', x: m(261.4), y: m(64), r: m(9.8), tx: m(5), ty: m(14) },
		{ bit: 18, kind: 'hitc', x: m(240.3), y: m(85.2), r: m(9.8), tx: 0, ty: m(14) },
		...stick(m(101.35), m(103.5), 0, 27, -1, m(23.5), 'hitc', m(17)),
		...stick(m(194.75), m(103.5), 4, 31, 1, m(23.5), 'hitc', m(17)),
		{ bit: 23, kind: 'hitr', x: m(148.5), y: m(44), w: m(108), h: m(56), tx: 0, ty: 0 },
		{ bit: 21, kind: 'hitr', x: m(80.6), y: m(32.8), w: m(9.5), h: m(14.7), rot: -12, tx: -m(4), ty: -m(14) },
		{ bit: 20, kind: 'hitr', x: m(216.2), y: m(32.8), w: m(9.5), h: m(14.7), rot: 12, tx: m(4), ty: -m(14) },
		{ bit: 22, kind: 'hitc', x: m(148.1), y: m(101.1), r: m(11), tx: 0, ty: m(17) }
	];

	export const familyOf = (column: string): Family | 'gc' =>
		column == 'PS3' || column == 'PS4 / PS5'
			? 'ps'
			: column == 'Switch 2 GC' || column == 'Exlene GameCube'
				? 'gc'
				: column == 'Xbox One S / X|S' || column == 'Steam' || column == 'Google Stadia'
					? 'xbox'
					: 'nintendo';
</script>

<script lang="ts">
	let {
		family,
		has,
		label,
		tag,
		active = [],
		dropHover = undefined,
		onpick,
		art = undefined
	}: {
		family: Family;
		has: (bit: number) => boolean;
		label: (bit: number) => string;
		tag: (bit: number) => { text: string; changed: boolean } | undefined;
		active?: number[];
		dropHover?: number;
		onpick?: (bit: number) => void;
		art?: string;
	} = $props();

	const targets = $derived((art ? dualsenseArt : layouts[family]).filter((t) => has(t.bit)));
	const short = (s: string) =>
		s
			.replace(/^(Left|Right) stick (left|right|up|down)$/i, '')
			.replace(/TouchPad/i, 'Touchpad')
			.replace(/Triangle/i, '△')
			.replace(/Circle/i, '○')
			.replace(/Square/i, '□')
			.replace(/^Cross$/i, '✕');
	const arrow = 'M -7 -9 L 9 0 L -7 9 Z';
</script>

<svg viewBox={art ? '0 -110 1000 830' : '0 0 1000 680'} class="w-full select-none" role="group" aria-label="Your controller">
	{#if art}
		<image href={art} x="0" y="0" width="1000" height={Math.round(210 * S)} />
		<!-- the drawing's logo (the PS button) is removed: a plain button in its place -->
		<circle cx="499" cy="340" r="24" fill="none" stroke="white" stroke-width="5" />
	{:else}
	<!-- body -->
	<path
		d="M 230 150 C 320 125 680 125 770 150 C 860 172 915 235 940 360 C 972 505 965 615 885 638 C 812 657 765 588 725 528 C 695 484 655 468 605 468 L 395 468 C 345 468 305 484 275 528 C 235 588 188 657 115 638 C 35 615 28 505 60 360 C 85 235 140 172 230 150 Z"
		class="fill-surface-300 dark:fill-surface-700 stroke-surface-500"
		stroke-width="3"
	/>
	{/if}
	{#each targets as t (t.bit)}
		{@const on = active.includes(t.bit)}
		{@const hover = dropHover == t.bit}
		{@const cls = `${hover ? 'fill-primary-500' : on ? 'fill-tertiary-400' : 'fill-surface-50 dark:fill-surface-900'} stroke-surface-600 dark:stroke-surface-400`}
		{@const tg = tag(t.bit)}
		<g
			data-ctrl-bit={t.bit}
			class="cursor-pointer"
			role="button"
			tabindex="-1"
			aria-label={label(t.bit)}
			onclick={() => onpick?.(t.bit)}
			onkeydown={(e) => e.key == 'Enter' && onpick?.(t.bit)}
		>
			<title>{label(t.bit)}{tg ? ` → ${tg.text}` : ''}</title>
			{#if t.kind == 'round'}
				<circle cx={t.x} cy={t.y} r={t.r} class={cls} stroke-width="3" />
				<text x={t.x} y={t.y + 10} text-anchor="middle" font-size={short(label(t.bit)).length > 2 ? Math.min(17, (t.r ?? 20) * 0.62) : (t.r ?? 20) > 24 ? 30 : 17} font-weight="700" class="fill-surface-900 dark:fill-surface-50 pointer-events-none">{short(label(t.bit))}</text>
			{:else if t.kind == 'hitc' || t.kind == 'hitr'}
				{@const hl = hover ? 'fill-primary-500/60 stroke-primary-500' : on ? 'fill-tertiary-400/60 stroke-tertiary-500' : 'fill-transparent stroke-transparent'}
				{#if t.kind == 'hitc'}
					<circle cx={t.x} cy={t.y} r={(t.r ?? 20) + 4} class={hl} stroke-width="5" />
				{:else}
					<rect x={t.x - (t.w ?? 0) / 2 - 4} y={t.y - (t.h ?? 0) / 2 - 4} width={(t.w ?? 0) + 8} height={(t.h ?? 0) + 8} rx="12" transform={t.rot ? `rotate(${t.rot} ${t.x} ${t.y})` : undefined} class={hl} stroke-width="5" />
				{/if}
				{#if t.text}
					<text x={t.x} y={t.y + 9} text-anchor="middle" font-size="24" font-weight="700" fill="white" class="pointer-events-none">{t.text}</text>
				{/if}
			{:else if t.kind == 'cap'}
				<circle cx={t.x} cy={t.y} r={(t.r ?? 38) + 22} class="fill-surface-400/40" />
				<circle cx={t.x} cy={t.y} r={t.r} class={cls} stroke-width="3" />
				<text x={t.x} y={t.y + 8} text-anchor="middle" font-size="22" font-weight="700" class="fill-surface-900 dark:fill-surface-50 pointer-events-none">{label(t.bit)}</text>
			{:else if t.kind == 'dir'}
				<circle cx={t.x} cy={t.y} r={t.r} class={cls} stroke-width="2.5" />
				<path d={arrow} transform="translate({t.x} {t.y}) rotate({t.rot})" class="fill-surface-700 dark:fill-surface-200 pointer-events-none" />
			{:else if t.kind == 'arm'}
				<rect x={t.x - (t.w ?? 0) / 2} y={t.y - (t.h ?? 0) / 2} width={t.w} height={t.h} rx="7" class={cls} stroke-width="3" />
			{:else if t.kind == 'pad'}
				<rect x={t.x - (t.w ?? 0) / 2} y={t.y - (t.h ?? 0) / 2} width={t.w} height={t.h} rx="18" class={cls} stroke-width="3" />
				<text x={t.x} y={t.y + 9} text-anchor="middle" font-size="24" font-weight="700" class="fill-surface-900 dark:fill-surface-50 pointer-events-none">{short(label(t.bit))}</text>
			{:else}
				<rect
					x={t.x - (t.w ?? 0) / 2}
					y={t.y - (t.h ?? 0) / 2}
					width={t.w}
					height={t.h}
					rx={t.kind == 'square' ? 6 : Math.min((t.h ?? 0) / 2, 22)}
					transform={t.rot ? `rotate(${t.rot} ${t.x} ${t.y})` : undefined}
					class={cls}
					stroke-width="3"
				/>
				{#if t.kind == 'trigger' || t.kind == 'shoulder' || t.kind == 'tab'}
					<text x={t.x} y={t.y + 6} text-anchor="middle" font-size={t.kind == 'tab' ? 16 : 24} font-weight="700" class="fill-surface-900 dark:fill-surface-50 pointer-events-none">{short(label(t.bit))}</text>
				{/if}
			{/if}
			{#if tg}
				{@const w = Math.max(40, tg.text.length * 14 + 22)}
				{@const cx = t.x + t.tx}
				{@const cy = t.y + t.ty + (t.kind == 'cap' ? 0 : 0)}
				{#if t.kind != 'cap' || tg.changed}
					<g class="pointer-events-none">
						<rect
							x={cx - w / 2}
							y={t.kind == 'cap' ? cy + 22 : cy - 17}
							width={w}
							height="34"
							rx="17"
							class={tg.changed ? 'fill-warning-600' : 'fill-primary-500'}
						/>
						<text x={cx} y={(t.kind == 'cap' ? cy + 22 : cy - 17) + 25} text-anchor="middle" font-size="21" font-weight="700" fill="white">{tg.text}</text>
					</g>
				{/if}
			{/if}
		</g>
	{/each}
</svg>
