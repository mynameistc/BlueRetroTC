<script lang="ts">
	interface Props {
		cx: number;
		cy: number;
		s?: number;
		up: boolean;
		down: boolean;
		left: boolean;
		right: boolean;
		color?: string;
	}
	let { cx, cy, s = 13, up, down, left, right, color = '#3a3a44' }: Props = $props();
	const lit = '#ffffff';
</script>

<rect x={cx - s / 2} y={cy - s * 1.5} width={s} height={s * 3} rx="3" fill={color} />
<rect x={cx - s * 1.5} y={cy - s / 2} width={s * 3} height={s} rx="3" fill={color} />
{#if up}<rect x={cx - s / 2} y={cy - s * 1.5} width={s} height={s} rx="3" fill={lit} filter="url(#glow)" />{/if}
{#if down}<rect x={cx - s / 2} y={cy + s / 2} width={s} height={s} rx="3" fill={lit} filter="url(#glow)" />{/if}
{#if left}<rect x={cx - s * 1.5} y={cy - s / 2} width={s} height={s} rx="3" fill={lit} filter="url(#glow)" />{/if}
{#if right}<rect x={cx + s / 2} y={cy - s / 2} width={s} height={s} rx="3" fill={lit} filter="url(#glow)" />{/if}
