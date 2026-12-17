<script lang="ts">
	/* Photo: "Nintendo-64-Controller-Gray-Flat.jpg" by Evan-Amos, Wikimedia Commons, public domain.
	 * Coordinates are the 960x945 photo's pixels. The Nintendo badge is patched over.
	 */
	import { base } from '$app/paths';
	import type { LiveState } from './live';
	import { B, pressed, norm } from './live';
	import { hiFill as f, hiStroke as k } from './photo';
	import PhotoDefs from './PhotoDefs.svelte';
	import N64Pad from './N64Pad.svelte';
	let { s }: { s: LiveState } = $props();
	let ok = $state(true);
	const g = 'url(#pglow)';
	const p = (...b: number[]) => pressed(s, ...b);
</script>

{#if ok}
	<svg viewBox="0 0 960 945" class="w-full max-w-xl" role="img" aria-label="N64 controller view">
		<PhotoDefs />
		<image href="{base}/tester/n64.jpg" width="960" height="945" onerror={() => (ok = false)} />
		<rect x="380" y="118" width="208" height="50" rx="24" fill="#c2c2c2" filter="url(#psoft)" />

		{#if p(B.LS)}<path d="M110 150 Q 150 108 300 100 L 305 140 Q 170 150 120 175 Z" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RS)}<path d="M850 150 Q 810 108 660 100 L 655 140 Q 790 150 840 175 Z" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}

		{#if p(B.LD_UP)}<rect x="173" y="238" width="52" height="58" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_DOWN)}<rect x="173" y="334" width="52" height="58" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_LEFT)}<rect x="122" y="289" width="58" height="52" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.LD_RIGHT)}<rect x="218" y="289" width="58" height="52" rx="6" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}

		{#if p(B.MM)}<circle cx="486" cy="337" r="35" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_LEFT)}<circle cx="662" cy="333" r="35" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RB_DOWN)}<circle cx="727" cy="398" r="35" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RY_UP)}<circle cx="797" cy="228" r="28" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RX_LEFT, B.RB_UP)}<circle cx="744" cy="276" r="28" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RX_RIGHT)}<circle cx="853" cy="278" r="28" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}
		{#if p(B.RY_DOWN, B.RB_RIGHT)}<circle cx="799" cy="329" r="28" fill={f} stroke={k} stroke-width="5" filter={g} />{/if}

		<!-- Stick: hide the photo's cap and draw one that moves -->
		<circle cx="490" cy="518" r="52" fill="#575757" />
		<circle cx={490 + norm(s, 0) * 40} cy={518 - norm(s, 1) * 40} r="44" fill="#dcdcdc" stroke="#333" stroke-width="5" />

		<!-- Z is underneath; show it on the center grip -->
		<rect x="440" y="740" width="100" height="56" rx="28" fill={p(B.LM, B.RM) ? f : '#00000022'} stroke={p(B.LM, B.RM) ? k : '#00000044'} stroke-width="5" filter={p(B.LM, B.RM) ? g : undefined} />
		<text x="490" y="778" text-anchor="middle" font-size="30" font-weight="700" fill="#333">Z</text>
	</svg>
{:else}
	<N64Pad {s} />
{/if}
