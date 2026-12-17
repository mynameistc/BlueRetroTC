<script lang="ts">
	/* GameCube controller drawn over gc-controller.svg, adapted from "GCController_Layout.svg" by
	 * Alphathon (Wikimedia Commons, CC BY-SA 3.0). Overlays use that file's coordinates.
	 */
	import { base } from '$app/paths';
	import type { LiveState } from './live';
	import { B, pressed, norm } from './live';
	let { s }: { s: LiveState } = $props();

	const lx = $derived(norm(s, 0));
	const ly = $derived(norm(s, 1));
	const cx = $derived(norm(s, 2));
	const cy = $derived(norm(s, 3));
	const lt = $derived(Math.max(0, norm(s, 4)));
	const rt = $derived(Math.max(0, norm(s, 5)));

	const hi = 'rgba(255,255,255,0.55)';
	const ring = '#ffffff';
	const glow = 'url(#gcglow)';
	/* Paths copied from the art so the highlight matches each button's shape */
	const yPath =
		'M4487.297,672.681c-8.889-112.396-236.646-62.308-273.91-45.485c-37.264,16.823-207.073,96.898-134.669,194.161c83.202,86.025,136.636-11.178,211.14-46.641C4386.82,737.157,4490.734,790.5,4487.297,672.681z';
	const xPath =
		'M4897.257,913.106c-16.822-37.264-96.897-207.073-194.161-134.67c-86.025,83.202,11.178,136.636,46.641,211.141c37.56,96.962-15.783,200.876,102.035,197.438C4964.168,1178.127,4914.08,950.37,4897.257,913.106z';
	const zPath =
		'M4862.77,543.293c-8.855-19.636-136.71-106.2-302.801-151.075s-431.57-73.446-455.203-64.418s-20.008,92.95-20.008,92.95l730.548,228.689C4815.306,649.439,4871.625,562.929,4862.77,543.293z';
</script>

<svg viewBox="1280 120 3920 2720" class="w-full max-w-xl" role="img" aria-label="GameCube controller view">
	<defs>
		<filter id="gcglow" x="-50%" y="-50%" width="200%" height="200%">
			<feGaussianBlur stdDeviation="30" result="b" />
			<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
		</filter>
		<clipPath id="gcL"><ellipse cx="2016" cy="600" rx="381.555" ry="410.274" /></clipPath>
		<clipPath id="gcR"><ellipse cx="4444" cy="601" rx="381.555" ry="410.274" /></clipPath>
		<!-- The part of each trigger the body doesn't cover -->
		<mask id="gcTrig" maskUnits="userSpaceOnUse" x="1280" y="120" width="3920" height="2720">
			<ellipse cx="2016" cy="600" rx="381.555" ry="410.274" fill="white" />
			<ellipse cx="4444" cy="601" rx="381.555" ry="410.274" fill="white" />
			<path d="M3227.899,120.173c-783.427,0-1504.381,382.763-1504.381,382.763l447.267,1463.6c0,0,200.018-494.059,1044.963-494.059c807.356,0,1061.166,473.807,1061.166,473.807L4700.48,494.936C4700.48,494.936,4011.56,120.173,3227.899,120.173z" fill="black" />
			<path d="M3049.206,1753.401c-122.758-188.311-176.878-182.527-252.715-305.763c-97.796-158.918,14.472-476.005-199.592-766.219c-174.591-236.698-591.611-384.653-941.213-138.619c-373.079,262.558-355.83,699.77-175.218,973.886c189.643,287.821,445.085,264.055,582.852,407.409c85.999,89.487,101.857,265.086,203.892,370.361c143.789,148.355,380.245,225.332,639.15,61.496C3122.078,2219.447,3161.973,1926.385,3049.206,1753.401z" fill="black" />
			<path d="M4789.313,542.801c-349.602-246.034-766.621-98.079-941.213,138.619c-214.063,290.214-101.795,607.301-199.592,766.219c-75.836,123.235-129.957,117.452-252.715,305.763c-112.766,172.983-72.872,466.046,142.844,602.552c258.905,163.836,495.362,86.859,639.151-61.496c102.034-105.275,117.892-280.874,203.892-370.361c137.767-143.354,393.208-119.588,582.852-407.409C5145.144,1242.57,5162.393,805.358,4789.313,542.801z" fill="black" />
		</mask>
	</defs>

	<image href="{base}/tester/gc-controller.svg" x="1280" y="120" width="3920" height="2720" />
	<!-- Trigger depth fills the visible top of each trigger; the click into the digital button rings it -->
	<g mask="url(#gcTrig)">
		<rect x="1600" y={470 - lt * 290} width="840" height={lt * 290 + 10} fill="#7c78e8" opacity="0.7" />
		<rect x="4030" y={470 - rt * 290} width="840" height={rt * 290 + 10} fill="#7c78e8" opacity="0.7" />
	</g>
	{#if pressed(s, B.LT)}
		<ellipse cx="2016" cy="600" rx="381.555" ry="410.274" fill="none" stroke={ring} stroke-width="40" filter={glow} mask="url(#gcTrig)" />
	{/if}
	{#if pressed(s, B.RT)}
		<ellipse cx="4444" cy="601" rx="381.555" ry="410.274" fill="none" stroke={ring} stroke-width="40" filter={glow} mask="url(#gcTrig)" />
	{/if}

	<!-- Main stick cap, same rings as the original art, moved by the stick -->
	<g transform="translate({lx * 200} {-ly * 200})">
		<ellipse cx="2065.648" cy="1124.887" rx="248.436" ry="238.772" />
		<ellipse fill="#EEEEEE" cx="2065.648" cy="1124.887" rx="234.287" ry="225.174" />
		<ellipse fill="#ACACAC" cx="2064.066" cy="1125.85" rx="211.472" ry="199.687" />
		<ellipse fill="#EEEEEE" cx="2064.066" cy="1125.85" rx="199.429" ry="188.315" />
		<ellipse fill="#ACACAC" cx="2063.894" cy="1131.111" rx="135.663" ry="128.104" />
		<ellipse fill="#EEEEEE" cx="2063.893" cy="1131.111" rx="123.949" ry="117.042" />
		<ellipse fill="#ACACAC" cx="2066.046" cy="1131.023" rx="53.975" ry="50.966" />
		<ellipse fill="#EEEEEE" cx="2066.043" cy="1131.027" rx="42.118" ry="39.771" />
	</g>

	<!-- C-stick cap -->
	<g transform="translate({cx * 150} {-cy * 150})">
		<circle fill="#5F5500" cx="3824" cy="1976" r="144" />
		<circle fill="#FFE400" cx="3824" cy="1976" r="128" />
		<text transform="matrix(0.7382 0 0 1 3780.46 2035.7549)" font-family="'Arial Black', Arial, sans-serif" font-weight="bold" font-size="163.5285">C</text>
	</g>

	<!-- Pressed buttons -->
	{#if pressed(s, B.RB_DOWN)}<circle cx="4408" cy="1104" r="224" fill={hi} stroke={ring} stroke-width="30" filter={glow} />{/if}
	{#if pressed(s, B.RB_LEFT)}<circle cx="3968" cy="1336" r="130" fill={hi} stroke={ring} stroke-width="30" filter={glow} />{/if}
	{#if pressed(s, B.RB_UP)}<path d={yPath} fill={hi} stroke={ring} stroke-width="30" filter={glow} />{/if}
	{#if pressed(s, B.RB_RIGHT)}<path d={xPath} fill={hi} stroke={ring} stroke-width="30" filter={glow} />{/if}
	{#if pressed(s, B.LS, B.RS)}<path d={zPath} fill={hi} stroke={ring} stroke-width="30" filter={glow} />{/if}
	{#if pressed(s, B.MM)}<circle cx="3226" cy="1280" r="82" fill={hi} stroke={ring} stroke-width="25" filter={glow} />{/if}
	{#if pressed(s, B.LD_UP)}<rect x="2554" y="1748" width="146" height="160" fill={hi} stroke={ring} stroke-width="25" filter={glow} />{/if}
	{#if pressed(s, B.LD_DOWN)}<rect x="2554" y="2048" width="146" height="163" fill={hi} stroke={ring} stroke-width="25" filter={glow} />{/if}
	{#if pressed(s, B.LD_LEFT)}<rect x="2396" y="1909" width="158" height="139" fill={hi} stroke={ring} stroke-width="25" filter={glow} />{/if}
	{#if pressed(s, B.LD_RIGHT)}<rect x="2700" y="1909" width="160" height="137" fill={hi} stroke={ring} stroke-width="25" filter={glow} />{/if}
</svg>
