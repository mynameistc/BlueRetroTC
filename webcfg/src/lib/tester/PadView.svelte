<script lang="ts">
	/* Picks the controller picture for a console view; shared by the tester and the mapping page */
	import type { LiveState } from './live';
	import GcPad from './GcPad.svelte';
	import N64Photo from './N64Photo.svelte';
	import DcPhoto from './DcPhoto.svelte';
	import PcePad from './PcePad.svelte';
	import PcePhoto from './PcePhoto.svelte';
	import GenericPad from './GenericPad.svelte';
	let { s, view, column, sixButton = false }: { s: LiveState; view: string; column: string; sixButton?: boolean } = $props();
</script>

{#if view == 'gc'}
	<GcPad {s} />
{:else if view == 'n64'}
	<N64Photo {s} />
{:else if view == 'dc'}
	<DcPhoto {s} />
{:else if view == 'pce'}
	{#if sixButton}
		<PcePad {s} sixButton />
	{:else}
		<PcePhoto {s} />
	{/if}
{:else}
	<GenericPad {s} {column} />
{/if}
