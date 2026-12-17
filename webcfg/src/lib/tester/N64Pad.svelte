<script lang="ts">
	import type { LiveState } from './live';
	import { B, pressed, norm } from './live';
	import Stick from './Stick.svelte';
	import Trigger from './Trigger.svelte';
	import Btn from './Btn.svelte';
	import Dpad from './Dpad.svelte';
	import Glow from './Glow.svelte';
	let { s }: { s: LiveState } = $props();
	const body = '#a9a9b4';
	const c = '#f2c230';
</script>

<svg viewBox="0 0 460 310" class="w-full max-w-xl" role="img" aria-label="N64 controller view">
	<Glow />
	<ellipse cx="100" cy="175" rx="52" ry="105" fill={body} />
	<ellipse cx="230" cy="200" rx="46" ry="95" fill={body} />
	<ellipse cx="360" cy="175" rx="52" ry="105" fill={body} />
	<rect x="48" y="48" width="364" height="110" rx="50" fill={body} />
	<Trigger x={50} y={22} w={90} value={pressed(s, B.LS) ? 1 : 0} digital={pressed(s, B.LS)} label="L" color="#6b6b78" />
	<Trigger x={320} y={22} w={90} value={pressed(s, B.RS) ? 1 : 0} digital={pressed(s, B.RS)} label="R" color="#6b6b78" />
	<Dpad cx={100} cy={102} s={15} up={pressed(s, B.LD_UP)} down={pressed(s, B.LD_DOWN)} left={pressed(s, B.LD_LEFT)} right={pressed(s, B.LD_RIGHT)} />
	<Btn cx={230} cy={98} r={11} on={pressed(s, B.MM)} color="#d9343a" label="S" fontSize={10} />
	<Stick cx={230} cy={170} r={26} x={norm(s, 0)} y={norm(s, 1)} octagon cap="#8c8c98" />
	<Btn cx={230} cy={262} rx={22} ry={9} on={pressed(s, B.LM, B.RM)} color="#5a5a66" label="Z" fontSize={10} />
	<Btn cx={318} cy={128} r={15} on={pressed(s, B.RB_DOWN)} color="#2d5bd3" label="A" />
	<Btn cx={294} cy={100} r={15} on={pressed(s, B.RB_LEFT)} color="#1e9e4a" label="B" />
	<Btn cx={376} cy={70} r={10} on={pressed(s, B.RY_UP)} color={c} label="▲" text="#1b1b24" fontSize={9} />
	<Btn cx={376} cy={114} r={10} on={pressed(s, B.RY_DOWN, B.RB_RIGHT)} color={c} label="▼" text="#1b1b24" fontSize={9} />
	<Btn cx={354} cy={92} r={10} on={pressed(s, B.RX_LEFT, B.RB_UP)} color={c} label="◀" text="#1b1b24" fontSize={9} />
	<Btn cx={398} cy={92} r={10} on={pressed(s, B.RX_RIGHT)} color={c} label="▶" text="#1b1b24" fontSize={9} />
</svg>
