<script lang="ts">
	import type { LiveState } from './live';
	import { labelFor, norm, pressed } from './live';
	let { s, column }: { s: LiveState; column: string } = $props();
	const axisNames = ['Left X', 'Left Y', 'Right X', 'Right Y', 'Left trigger', 'Right trigger'];
	const buttons = $derived(
		Array.from({ length: 32 }, (_, bit) => ({ bit, label: labelFor(column, bit) })).filter(
			(b) => b.label && !b.label.startsWith('*')
		)
	);
</script>

<div class="flex flex-col gap-4 w-full max-w-xl">
	<div class="flex flex-wrap gap-2">
		{#each buttons as b}
			<span class="badge {pressed(s, b.bit) ? 'preset-filled-primary-500' : 'preset-outlined-surface-500'}">{b.label}</span>
		{/each}
	</div>
	{#each axisNames as name, i}
		{#if s.axesMax[i] || s.axesMin[i]}
			<div class="flex items-center gap-2 text-sm">
				<span class="w-28">{name}</span>
				<div class="relative h-3 flex-1 rounded bg-surface-200-800">
					<div
						class="absolute top-0 h-3 rounded bg-primary-500"
						style="left: {i >= 4 ? 0 : 50 + Math.min(0, norm(s, i)) * 50}%; width: {i >= 4
							? Math.max(0, norm(s, i)) * 100
							: Math.abs(norm(s, i)) * 50}%"
					></div>
				</div>
				<span class="w-12 text-right font-mono">{s.axes[i]}</span>
			</div>
		{/if}
	{/each}
</div>
