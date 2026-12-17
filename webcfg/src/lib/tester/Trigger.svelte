<script lang="ts">
	/* An analog trigger: value 0..1, digital = the click past the end */
	interface Props {
		x: number;
		y: number;
		w?: number;
		h?: number;
		value: number;
		digital?: boolean;
		label: string;
		color?: string;
	}
	let { x, y, w = 70, h = 16, value, digital = false, label, color = '#7c78e8' }: Props = $props();
	const v = $derived(Math.max(0, Math.min(1, value)));
</script>

<rect {x} {y} width={w} height={h} rx="5" fill="#ffffffaa" stroke={digital ? '#ffffff' : '#00000055'} stroke-width={digital ? 3 : 1} filter={digital ? 'url(#glow)' : undefined} />
<rect {x} {y} width={w * v} height={h} rx="5" fill={color} />
<text x={x + w / 2} y={y + h - 4} text-anchor="middle" font-size="11" font-weight="700" fill="#1b1b24">{label}{digital ? ' ●' : ''}</text>
