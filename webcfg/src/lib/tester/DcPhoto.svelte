<script lang="ts">
	/* Photo: "Sega-Dreamcast-Controller-FL.jpg" by Evan-Amos, Wikimedia Commons, public domain.
	 * Coordinates are the 960x1006 photo's pixels. The Dreamcast logo is patched over.
	 */
	import { base } from '$app/paths';
	import type { LiveState } from './live';
	import { B, pressed, norm } from './live';
	import { hiFill as f, hiStroke as k } from './photo';
	import PhotoDefs from './PhotoDefs.svelte';
	import DcPad from './DcPad.svelte';
	let { s }: { s: LiveState } = $props();
	let ok = $state(true);
	const g = 'url(#pglow)';
	const p = (...b: number[]) => pressed(s, ...b);
	const lt = $derived(Math.max(0, norm(s, 4)));
	const rt = $derived(Math.max(0, norm(s, 5)));
</script>

{#if ok}
	<svg viewBox="0 0 960 1006" class="w-full max-w-md" role="img" aria-label="Dreamcast controller view">
		<PhotoDefs />
		<image href="{base}/tester/dc.jpg" width="960" height="1006" onerror={() => (ok = false)} />
		<ellipse cx="558" cy="132" rx="74" ry="52" fill="#d3d4d1" filter="url(#psoft)" />

		<!-- L and R are on the back, so show them as gauges in the top corners -->
		<rect x="20" y="20" width="200" height="40" rx="10" fill="#ffffffcc" stroke={p(B.LM) ? k : '#888'} stroke-width={p(B.LM) ? 6 : 3} filter={p(B.LM) ? g : undefined} />
		<rect x="20" y="20" width={200 * lt} height="40" rx="10" fill="#4f7fd9" />
		<text x="120" y="50" text-anchor="middle" font-size="26" font-weight="700" fill="#1b1b24">L</text>
		<rect x="740" y="20" width="200" height="40" rx="10" fill="#ffffffcc" stroke={p(B.RM) ? k : '#888'} stroke-width={p(B.RM) ? 6 : 3} filter={p(B.RM) ? g : undefined} />
		<rect x="740" y="20" width={200 * rt} height="40" rx="10" fill="#4f7fd9" />
		<text x="840" y="50" text-anchor="middle" font-size="26" font-weight="700" fill="#1b1b24">R</text>

		{#if p(B.LD_UP)}<rect x="212" y="335" width="52" height="58" rx="8" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_DOWN)}<rect x="212" y="407" width="52" height="58" rx="8" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_LEFT)}<rect x="173" y="374" width="58" height="52" rx="8" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_RIGHT)}<rect x="245" y="374" width="58" height="52" rx="8" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}

		{#if p(B.RB_UP)}<circle cx="768" cy="359" r="31" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_LEFT)}<circle cx="682" cy="400" r="31" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_RIGHT)}<circle cx="818" cy="446" r="31" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_DOWN)}<circle cx="736" cy="481" r="31" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.MM)}<path d="M429 555 L 470 615 L 388 615 Z" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}

		<!-- Stick: hide the photo's cap and draw one that moves -->
		<circle cx="238" cy="223" r="58" fill="#d0d0d4" />
		<circle cx={238 + norm(s, 0) * 30} cy={223 - norm(s, 1) * 30} r="46" fill="#bdbdc2" stroke="#8a8a90" stroke-width="5" />
	</svg>
{:else}
	<DcPad {s} />
{/if}
