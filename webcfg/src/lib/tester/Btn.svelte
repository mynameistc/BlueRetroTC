<script lang="ts">
	/* A round or pill button that lights up when pressed */
	interface Props {
		cx: number;
		cy: number;
		r?: number;
		rx?: number;
		ry?: number;
		on: boolean;
		color: string;
		label?: string;
		text?: string;
		fontSize?: number;
	}
	let { cx, cy, r = 12, rx, ry, on, color, label = '', text = '#ffffff', fontSize = 11 }: Props = $props();
</script>

<ellipse
	{cx}
	{cy}
	rx={rx ?? r}
	ry={ry ?? r}
	fill={color}
	opacity={on ? 1 : 0.45}
	stroke={on ? '#ffffff' : '#00000055'}
	stroke-width={on ? 3 : 1}
	filter={on ? 'url(#glow)' : undefined}
/>
{#if label}
	<text x={cx} y={cy + fontSize * 0.36} text-anchor="middle" font-size={fontSize} font-weight="700" fill={text} opacity={on ? 1 : 0.8}>{label}</text>
{/if}
