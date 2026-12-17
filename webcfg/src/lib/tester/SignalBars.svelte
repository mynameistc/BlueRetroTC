<script lang="ts">
	import { bars, quality, signalText } from './signal';
	let { rssi, ble = true, label = true }: { rssi: number | undefined; ble?: boolean; label?: boolean } = $props();
	const b = $derived(bars(rssi, ble));
	const color = $derived(b >= 3 ? '#22c55e' : b == 2 ? '#eab308' : '#ef4444');
</script>

<span class="inline-flex items-center gap-1.5" title={rssi === undefined ? 'Measuring…' : `${quality(b)} (${signalText(rssi, ble)})`}>
	<svg viewBox="0 0 20 16" class="h-4 w-5" aria-hidden="true">
		{#each [0, 1, 2, 3] as i}
			<rect x={i * 5} y={12 - i * 4} width="3.5" height={4 + i * 4} rx="1" fill={rssi !== undefined && i < b ? color : 'currentColor'} opacity={rssi !== undefined && i < b ? 1 : 0.25} />
		{/each}
	</svg>
	{#if label}<span class="text-sm">{rssi === undefined ? 'Measuring…' : signalText(rssi, ble)}</span>{/if}
</span>
