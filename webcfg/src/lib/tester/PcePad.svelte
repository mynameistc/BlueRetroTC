<script lang="ts">
	import type { LiveState } from './live';
	import { B, pressed } from './live';
	import Btn from './Btn.svelte';
	import Dpad from './Dpad.svelte';
	import Glow from './Glow.svelte';
	let { s, sixButton = false }: { s: LiveState; sixButton?: boolean } = $props();
	const btn = '#3e3e48';
</script>

<svg viewBox="0 0 460 260" class="w-full max-w-xl" role="img" aria-label="TurboGrafx-16 controller view">
	<Glow />
	<rect x="30" y="50" width="400" height="160" rx="22" fill="#1f1f25" />
	<rect x="40" y="60" width="380" height="140" rx="16" fill="none" stroke="#3a3a44" />
	<Dpad cx={115} cy={130} s={22} color="#33333c" up={pressed(s, B.LD_UP)} down={pressed(s, B.LD_DOWN)} left={pressed(s, B.LD_LEFT)} right={pressed(s, B.LD_RIGHT)} />
	<Btn cx={200} cy={162} rx={16} ry={7} on={pressed(s, B.MS)} color="#5a5a66" />
	<Btn cx={248} cy={162} rx={16} ry={7} on={pressed(s, B.MM)} color="#5a5a66" />
	<text x="200" y="184" text-anchor="middle" font-size="9" fill="#aaaab4">SELECT</text>
	<text x="248" y="184" text-anchor="middle" font-size="9" fill="#aaaab4">RUN</text>
	{#if sixButton}
		<Btn cx={290} cy={150} r={17} on={pressed(s, B.RB_LEFT)} color={btn} label="III" />
		<Btn cx={336} cy={150} r={17} on={pressed(s, B.RB_DOWN)} color={btn} label="II" />
		<Btn cx={382} cy={150} r={17} on={pressed(s, B.RB_RIGHT)} color={btn} label="I" />
		<Btn cx={290} cy={104} r={17} on={pressed(s, B.LM, B.LS)} color={btn} label="IV" />
		<Btn cx={336} cy={104} r={17} on={pressed(s, B.RB_UP)} color={btn} label="V" />
		<Btn cx={382} cy={104} r={17} on={pressed(s, B.RM, B.RS)} color={btn} label="VI" />
	{:else}
		<Btn cx={318} cy={140} r={20} on={pressed(s, B.RB_LEFT)} color={btn} label="II" fontSize={13} />
		<Btn cx={370} cy={140} r={20} on={pressed(s, B.RB_DOWN)} color={btn} label="I" fontSize={13} />
	{/if}
</svg>
