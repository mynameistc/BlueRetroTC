<script lang="ts">
	/* Photo: "NEC-TurboGrafx-16-Controller-FL.jpg" by Evan-Amos, Wikimedia Commons, public domain.
	 * Coordinates are the 960x536 photo's pixels. The TurboPad and TurboGrafx marks are patched over.
	 * This is the 2-button pad; 6-button mode uses the drawn pad.
	 */
	import { base } from '$app/paths';
	import type { LiveState } from './live';
	import { B, pressed } from './live';
	import { hiFill as f, hiStroke as k } from './photo';
	import PhotoDefs from './PhotoDefs.svelte';
	import PcePad from './PcePad.svelte';
	let { s }: { s: LiveState } = $props();
	let ok = $state(true);
	const g = 'url(#pglow)';
	const p = (...b: number[]) => pressed(s, ...b);
</script>

{#if ok}
	<svg viewBox="0 0 960 536" class="w-full max-w-xl" role="img" aria-label="TurboGrafx-16 controller view">
		<PhotoDefs />
		<image href="{base}/tester/tg16.jpg" width="960" height="536" onerror={() => (ok = false)} />
		<rect x="148" y="80" width="158" height="64" rx="14" fill="#474747" filter="url(#psoft)" />
		<path d="M398 100 L 600 106 L 600 172 L 398 166 Z" fill="#4e4e4b" filter="url(#psoft)" />

		{#if p(B.LD_UP)}<rect x="132" y="170" width="42" height="52" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_DOWN)}<rect x="132" y="258" width="42" height="52" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_LEFT)}<rect x="84" y="219" width="52" height="42" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_RIGHT)}<rect x="170" y="219" width="52" height="42" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.MS)}<ellipse cx="395" cy="317" rx="33" ry="16" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.MM)}<ellipse cx="492" cy="330" rx="33" ry="16" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_LEFT)}<circle cx="653" cy="368" r="40" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_DOWN)}<circle cx="757" cy="384" r="40" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
	</svg>
{:else}
	<PcePad {s} />
{/if}
