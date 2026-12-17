<script lang="ts">
	import type { LiveState } from './live';
	import { B, pressed, norm } from './live';
	import Stick from './Stick.svelte';
	import Trigger from './Trigger.svelte';
	import Btn from './Btn.svelte';
	import Dpad from './Dpad.svelte';
	import Glow from './Glow.svelte';
	let { s }: { s: LiveState } = $props();
	const body = '#4f4b9e';
</script>

<svg viewBox="0 0 460 310" class="w-full max-w-xl" role="img" aria-label="GameCube controller view">
	<Glow />
	<!-- One outline: wide top, grips angling down and out, shallow center -->
	<path
		d="M 150 74
		   C 195 62, 265 62, 310 74
		   C 370 56, 432 78, 440 140
		   C 448 205, 432 268, 392 288
		   C 356 304, 322 286, 306 254
		   C 292 228, 268 222, 230 222
		   C 192 222, 168 228, 154 254
		   C 138 286, 104 304, 68 288
		   C 28 268, 12 205, 20 140
		   C 28 78, 90 56, 150 74 Z"
		fill={body}
		stroke="#3c3984"
		stroke-width="2"
	/>
	<!-- Darker face plate behind the buttons, like the real pad -->
	<ellipse cx="335" cy="128" rx="68" ry="58" fill="#00000018" />
	<Trigger x={52} y={22} w={110} value={norm(s, 4)} digital={pressed(s, B.LT)} label="L" />
	<Trigger x={298} y={22} w={110} value={norm(s, 5)} digital={pressed(s, B.RT)} label="R" />
	<Btn cx={355} cy={56} rx={26} ry={8} on={pressed(s, B.LS, B.RS)} color="#7d5bd6" label="Z" fontSize={10} />
	<Stick cx={128} cy={128} r={30} x={norm(s, 0)} y={norm(s, 1)} octagon cap="#b9b9c6" />
	<Dpad cx={150} cy={204} up={pressed(s, B.LD_UP)} down={pressed(s, B.LD_DOWN)} left={pressed(s, B.LD_LEFT)} right={pressed(s, B.LD_RIGHT)} />
	<Stick cx={310} cy={204} r={24} x={norm(s, 2)} y={norm(s, 3)} octagon cap="#f2c230" label="C" />
	<Btn cx={230} cy={128} r={8} on={pressed(s, B.MM)} color="#b9b9c6" />
	<text x="230" y="152" text-anchor="middle" font-size="9" fill="#ffffffaa">START</text>
	<Btn cx={338} cy={130} r={21} on={pressed(s, B.RB_DOWN)} color="#1fae6b" label="A" fontSize={14} />
	<Btn cx={302} cy={156} r={11} on={pressed(s, B.RB_LEFT)} color="#d9343a" label="B" />
	<Btn cx={377} cy={112} rx={10} ry={17} on={pressed(s, B.RB_RIGHT)} color="#c9c9d4" label="X" text="#1b1b24" />
	<Btn cx={326} cy={96} rx={17} ry={9} on={pressed(s, B.RB_UP)} color="#c9c9d4" label="Y" text="#1b1b24" />
</svg>
