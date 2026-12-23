<script lang="ts">
	/* BlueRetroTC: what the adapter's button and the controller shortcuts do, per system.
	 * Mirrors main/system/manager.c (boot_btn_hdl, power_on_hdl), main/adapter/macro.c
	 * and config_default_combo in main/adapter/config.c. When an adapter is connected
	 * the shortcut buttons are read from its own config, so remapped ones show as they are.
	 */
	import { base } from '$app/paths';
	import { isFullyInitialized, deviceConfig } from '$lib/stores';
	import { getService, getCharacteristic } from '$lib/utilities';
	import { withGatt } from '$lib/utilities/gattLock';
	import { btnList, labelName } from '$lib/constants';
	import { hardwareInfo, systemNames } from '$lib/tester/hardware';
	import { parseConfig } from '$lib/mapping/model';

	/* BR_COMBO_* order: BASE_1..4, SYS_RESET, BT_INQUIRY, SYS_POWER_OFF, FACTORY_RESET, DEEP_SLEEP, WIRED_RST */
	const CB_BASE = 118;
	const PAD = { LD_UP: 11, LD_DOWN: 10, RB_LEFT: 16, RB_RIGHT: 17, RB_DOWN: 18, RB_UP: 19, MM: 20, MS: 21, MQ: 23, LM: 24, RM: 28 };
	const defaultsGc = [PAD.LM, PAD.RM, PAD.MQ, PAD.RB_UP, PAD.RB_DOWN, PAD.RB_RIGHT, PAD.RB_LEFT, PAD.LD_UP, PAD.LD_DOWN, PAD.MS];
	const defaultsOther = [PAD.LM, PAD.RM, PAD.MM, PAD.RB_UP, PAD.RB_LEFT, PAD.RB_RIGHT, PAD.RB_DOWN, PAD.LD_UP, PAD.LD_DOWN, PAD.MS];

	/* ---------- what the user is looking at ---------- */
	const hw = $derived(hardwareInfo($deviceConfig?.appName, $deviceConfig?.appVersion));
	const systemChoices = [...new Set(Object.values(systemNames))];
	let systemSel = $state('auto');
	const system = $derived(systemSel == 'auto' ? (hw.system ?? 'GameCube') : systemSel);
	const isGcBuild = $derived(system == 'GameCube');

	/* Internal vs external is detected at boot from the wiring, not by system:
	 * HW1 is always external; an HW2 board is internal when wired into a console. */
	let typeSel = $state('auto');
	const autoInternal = $derived(hw.hw != 'HW1' && system != 'Universal');
	const internal = $derived(typeSel == 'auto' ? autoInternal : typeSel == 'internal');

	const controllers = [
		{ name: 'DualSense / DualShock 4', column: 'PS4 / PS5' },
		{ name: 'Switch 2 GameCube controller', column: 'Switch 2 GC' },
		{ name: 'Switch Pro / Pro 2', column: 'WiiU / SW 1/2 Pro' },
		{ name: 'Xbox', column: 'Xbox One S / X|S' },
		{ name: '8BitDo SN30 / SF30', column: '8bitdo SN30/SF30' },
		{ name: 'PS3', column: 'PS3' },
		{ name: 'Generic names', column: 'Default' }
	];
	let controllerCol = $state('PS4 / PS5');

	const genericNames: Record<number, string> = {
		8: 'D-pad left', 9: 'D-pad right', 10: 'D-pad down', 11: 'D-pad up',
		16: 'Face left', 17: 'Face right', 18: 'Face bottom', 19: 'Face top',
		20: 'Start / Menu', 21: 'Select / View', 22: 'Home', 23: 'Capture / Share',
		24: 'Left trigger', 25: 'Left shoulder', 28: 'Right trigger', 29: 'Right shoulder'
	};
	const label = (bit: number) => {
		const idx = labelName.indexOf(controllerCol);
		const l = idx > 0 ? (btnList[bit]?.[idx] ?? '').replace(/^\*+/, '') : '';
		return l || genericNames[bit] || `Button ${bit}`;
	};
	const hasButton = (bit: number) => {
		const idx = labelName.indexOf(controllerCol);
		return idx <= 0 || (btnList[bit]?.[idx] ?? '') != '';
	};

	/* ---------- shortcut buttons: from the adapter if we can, else the defaults ---------- */
	let fromAdapter = $state<number[][] | undefined>(undefined);
	let readFailed = $state(false);
	let started = false;
	$effect(() => {
		if (!started && $isFullyInitialized) {
			started = true;
			readCombos();
		}
	});
	const readCombos = async () => {
		try {
			const serv = await getService();
			const config = await withGatt(async () => {
				const ctrl = await getCharacteristic(serv, 4);
				const data = await getCharacteristic(serv, 5);
				const buf = new Uint8Array(2051);
				const pos = new Uint16Array([0, 0]);
				for (;;) {
					await ctrl.writeValue(pos);
					const v = await data.readValue();
					buf.set(new Uint8Array(v.buffer), pos[1]);
					if (v.byteLength != 512) break;
					pos[1] += 512;
				}
				return buf;
			});
			const entries = parseConfig(config);
			const combos = Array.from({ length: 10 }, (_, i) =>
				entries.filter((e) => e.dst == CB_BASE + i).map((e) => e.src)
			);
			fromAdapter = combos.some((c) => c.length) ? combos : undefined;
		} catch (e) {
			console.log('reading shortcut buttons failed', e);
			readFailed = true;
		}
	};
	const usingAdapter = $derived(!!fromAdapter && systemSel == 'auto');
	const combo = $derived<number[][]>(
		usingAdapter ? fromAdapter! : (isGcBuild ? defaultsGc : defaultsOther).map((b) => [b])
	);
	const keys = (i: number) => {
		const srcs = combo[i] ?? [];
		return srcs.length ? [...new Set(srcs.map(label))].join(' or ') : '(not set)';
	};
	const baseKeys = $derived([0, 1, 2].map(keys));
	const missingBase = $derived([0, 1, 2].filter((i) => !(combo[i] ?? []).some(hasButton)).map(keys));

	const shortcuts = $derived([
		{
			what: 'Pairing on/off',
			keys: [...baseKeys, keys(5)],
			does: 'Starts looking for a new controller, or stops if it already is.'
		},
		{
			what: 'Reset console',
			keys: [...baseKeys, keys(4)],
			does: internal ? 'Presses the console\u2019s Reset.' : 'No effect on an external adapter (nothing wired to Reset).'
		},
		{
			what: internal ? 'Turn console off' : 'Disconnect all controllers',
			keys: [...baseKeys, keys(6)],
			does: internal
				? 'Disconnects the controllers and turns the console off.'
				: 'Disconnects every controller (an external adapter can\u2019t power the console off).'
		},
		{
			what: 'Switch controller mode',
			keys: [...baseKeys, keys(9)],
			does: 'Flips this port between GamePad and GamePad Alt (TG-16: 2 \u2194 6 buttons) and restarts the console port.'
		},
		{
			what: 'Factory reset',
			keys: [...baseKeys, keys(3), keys(7)],
			does: 'Erases settings and mappings, then restarts. The firmware stays as it is.',
			danger: true
		},
		{
			what: 'Adapter deep sleep',
			keys: [...baseKeys, keys(3), keys(8)],
			does: 'Puts the adapter to sleep (controllers disconnect) until it\u2019s powered off and on again.'
		}
	]);
</script>

<div class="flex flex-col gap-4 max-w-4xl">
	<div>
		<h2 class="h3">Buttons &amp; Shortcuts</h2>
		<p class="text-sm opacity-75">What the adapter's button and the controller shortcuts do on each system.</p>
	</div>

	<div class="flex flex-col md:flex-row gap-4">
		<label class="label">
			<span>System</span>
			<select class="select" bind:value={systemSel}>
				<option value="auto">{hw.system ? `This adapter (${hw.system})` : 'GameCube'}</option>
				{#each systemChoices as name}<option value={name}>{name}</option>{/each}
			</select>
		</label>
		<label class="label">
			<span>Adapter</span>
			<select class="select" bind:value={typeSel}>
				<option value="auto">{autoInternal ? 'Internal mod' : 'External adapter'}{hw.hw ? ` (${hw.hw})` : ''}</option>
				<option value="internal">Internal mod</option>
				<option value="external">External adapter</option>
			</select>
		</label>
		<label class="label">
			<span>Controller</span>
			<select class="select" bind:value={controllerCol}>
				{#each controllers as c}<option value={c.column}>{c.name}</option>{/each}
			</select>
		</label>
	</div>
	{#if typeSel == 'auto' && hw.hw == 'HW2'}
		<p class="text-xs opacity-60 -mt-2">
			HW2 boards are usually internal mods. The adapter decides by how it's wired: if yours is an HW2 in a separate box, pick External adapter.
		</p>
	{/if}

	<!-- Button -->
	<div class="card preset-tonal-surface p-4 flex flex-col gap-3">
		<div class="h4">{internal ? 'Reset button' : 'Pairing button'}</div>
		<p class="text-sm opacity-75">
			{#if internal}
				On an internal mod the console's own Reset button is BlueRetro's button.
			{:else}
				The button on the adapter.
			{/if}
			Hold times count from when you press it. Let go when the LEDs change.
		</p>
		<div class="table-wrap">
			<table class="table">
				<thead><tr><th>Press</th><th>What it does</th><th>LEDs</th></tr></thead>
				<tbody>
					{#if internal}
						<tr><td class="font-bold">Tap</td><td>Resets the console</td><td></td></tr>
						<tr><td class="font-bold">Tap twice quickly</td><td>Turns the console off (second press within 2 s)</td><td></td></tr>
					{:else}
						<tr><td class="font-bold">Tap</td><td>Pairing on/off</td><td></td></tr>
					{/if}
					<tr><td class="font-bold">Hold 1.5 s</td><td>Pairing on/off</td><td>Slow blink, once a second</td></tr>
					<tr><td class="font-bold">Hold 10 s</td><td>Disconnects all controllers</td><td>Fast blink</td></tr>
					<tr>
						<td class="font-bold text-error-500">Hold 20 s</td>
						<td class="text-error-500">Factory reset: erases settings and mappings</td>
						<td>Faster blink</td>
					</tr>
					<tr>
						<td class="font-bold text-error-500">Hold 30 s</td>
						<td class="text-error-500">Factory reset, and the firmware goes back to the version it shipped with</td>
						<td></td>
					</tr>
				</tbody>
			</table>
		</div>
		{#if internal}
			<div class="text-sm font-bold">While the console is off</div>
			<div class="table-wrap">
				<table class="table">
					<tbody>
						<tr><td class="font-bold w-40">Tap</td><td>Turns the console on</td></tr>
						<tr><td class="font-bold">Hold 1.5 s or more</td><td>Turns the console on with Reset held as it starts</td></tr>
						<tr><td class="font-bold">Paired controller</td><td>Turning on a paired controller turns the console on</td></tr>
					</tbody>
				</table>
			</div>
		{/if}
		<div class="text-sm">
			<div class="font-bold mb-1">Pairing turns on by itself</div>
			<ul class="list-disc pl-5 opacity-80 flex flex-col gap-1">
				{#if internal}
					<li>When the console turns on and no controller, Bluetooth or wired, is connected.</li>
					<li>Turning the console off disconnects the controllers.</li>
				{/if}
				<li>When the adapter starts and when the last controller disconnects, if Pairing mode is Auto (the default) in <a class="anchor" href="{base}/controller/global">Global</a>.</li>
				<li>Not while a controller is connected: for a second controller, use the button or the shortcut.</li>
			</ul>
		</div>
	</div>

	<!-- Shortcuts -->
	<div class="card preset-tonal-surface p-4 flex flex-col gap-3">
		<div class="h4">Controller shortcuts</div>
		<p class="text-sm opacity-75">
			Hold the buttons together, then let go of all of them. The action happens when you let go. Press triggers past halfway.
			{#if usingAdapter}
				<span class="badge preset-tonal-success ml-1">Read from this adapter</span>
			{:else if $isFullyInitialized && !readFailed && systemSel == 'auto'}
				<span class="badge preset-tonal-surface ml-1">Reading…</span>
			{:else}
				<span class="badge preset-tonal-surface ml-1">Defaults for {system}</span>
			{/if}
		</p>
		{#if isGcBuild && !usingAdapter}
			<p class="text-xs opacity-60">
				The GameCube build uses {keys(2)} instead of Start, so Melee's L + R + A + Start match reset doesn't trigger a shortcut.
			</p>
		{/if}
		{#if missingBase.length}
			<div class="card preset-tonal-warning p-3 text-sm">
				This controller has no {missingBase.join(' or ')}, so it can't do any shortcut. Remap it on the
				<a class="anchor" href="{base}/controller/buttons/advanced">Advanced Mapping</a> page (shortcut entries are the "COMBO BASE" and "CB …" destinations).
			</div>
		{/if}
		<div class="table-wrap">
			<table class="table">
				<thead><tr><th>Shortcut</th><th>Buttons</th><th>What it does</th></tr></thead>
				<tbody>
					{#each shortcuts as s}
						<tr>
							<td class="font-bold {s.danger ? 'text-error-500' : ''}">{s.what}</td>
							<td>
								<span class="flex flex-wrap gap-1 items-center">
									{#each s.keys as k, i}
										{#if i}<span class="opacity-50">+</span>{/if}
										<span class="chip preset-outlined-surface-500">{k}</span>
									{/each}
								</span>
							</td>
							<td class="text-sm">{s.does}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if usingAdapter}
			<p class="text-xs opacity-60">These are controller slot 1's shortcut buttons. Each slot keeps its own, usually the same.</p>
		{/if}
	</div>
</div>
