<script lang="ts">
	/* An analog stick: x, y in -1..1, up is positive */
	interface Props {
		cx: number;
		cy: number;
		r?: number;
		x: number;
		y: number;
		gate?: string;
		cap?: string;
		label?: string;
		octagon?: boolean;
	}
	let { cx, cy, r = 26, x, y, gate = '#00000033', cap = '#9a9aa6', label = '', octagon = false }: Props = $props();
	const oct = $derived(
		Array.from({ length: 8 }, (_, i) => {
			const a = (Math.PI / 4) * i + Math.PI / 8;
			return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
		}).join(' ')
	);
	const moved = $derived(Math.hypot(x, y) > 0.05);
</script>

{#if octagon}
	<polygon points={oct} fill={gate} />
{:else}
	<circle {cx} {cy} {r} fill={gate} />
{/if}
<line x1={cx} y1={cy} x2={cx + x * r * 0.72} y2={cy - y * r * 0.72} stroke="#ffffff88" stroke-width="2" />
<circle
	cx={cx + x * r * 0.72}
	cy={cy - y * r * 0.72}
	r={r * 0.46}
	fill={cap}
	stroke={moved ? '#ffffff' : '#00000055'}
	stroke-width={moved ? 2.5 : 1.5}
/>
{#if label}
	<text x={cx} y={cy - y * r * 0.72 + 4} text-anchor="middle" font-size="11" font-weight="700" fill="#1b1b24">{label}</text>
{/if}
