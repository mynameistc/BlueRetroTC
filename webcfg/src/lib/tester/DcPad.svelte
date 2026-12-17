<script lang="ts">
	import type { LiveState } from './live';
	import { B, pressed, norm } from './live';
	import Stick from './Stick.svelte';
	import Trigger from './Trigger.svelte';
	import Btn from './Btn.svelte';
	import Dpad from './Dpad.svelte';
	import Glow from './Glow.svelte';
	let { s }: { s: LiveState } = $props();
	const body = '#e4e4ea';
	const hasRight = $derived(s.axesMax[2] > 0);
</script>

<svg viewBox="0 0 460 310" class="w-full max-w-xl" role="img" aria-label="Dreamcast controller view">
	<Glow />
	<ellipse cx="118" cy="185" rx="88" ry="100" fill={body} stroke="#c4c4cc" />
	<ellipse cx="342" cy="185" rx="88" ry="100" fill={body} stroke="#c4c4cc" />
	<rect x="70" y="60" width="320" height="150" rx="60" fill={body} />
	<rect x="200" y="70" width="60" height="78" rx="6" fill="#c9c9d2" />
	<text x="230" y="112" text-anchor="middle" font-size="9" fill="#6c6c78">VMU</text>
	<Trigger x={52} y={24} w={110} value={norm(s, 4)} digital={pressed(s, B.LM)} label="L" color="#4f7fd9" />
	<Trigger x={298} y={24} w={110} value={norm(s, 5)} digital={pressed(s, B.RM)} label="R" color="#4f7fd9" />
	<Stick cx={122} cy={118} r={28} x={norm(s, 0)} y={norm(s, 1)} cap="#9a9aa6" />
	<Dpad cx={140} cy={210} s={15} up={pressed(s, B.LD_UP)} down={pressed(s, B.LD_DOWN)} left={pressed(s, B.LD_LEFT)} right={pressed(s, B.LD_RIGHT)} />
	{#if hasRight}
		<Stick cx={300} cy={222} r={20} x={norm(s, 2)} y={norm(s, 3)} cap="#9a9aa6" />
	{/if}
	<Btn cx={230} cy={180} r={8} on={pressed(s, B.MM)} color="#7a7a86" />
	<text x="230" y="202" text-anchor="middle" font-size="9" fill="#6c6c78">START</text>
	<Btn cx={346} cy={160} r={14} on={pressed(s, B.RB_DOWN)} color="#d9343a" label="A" />
	<Btn cx={376} cy={130} r={14} on={pressed(s, B.RB_RIGHT)} color="#2d5bd3" label="B" />
	<Btn cx={316} cy={130} r={14} on={pressed(s, B.RB_LEFT)} color="#e6b81e" label="X" text="#1b1b24" />
	<Btn cx={346} cy={100} r={14} on={pressed(s, B.RB_UP)} color="#1e9e4a" label="Y" />
</svg>
