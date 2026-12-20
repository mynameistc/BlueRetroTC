<script lang="ts">
	/* BlueRetroTC visual button mapping: click a button on the console's controller,
	 * then press (or pick) the controller button that should do it. Edits the same
	 * input config as the Advanced Mapping page, so it works with stock firmware too;
	 * "press a button" and "try it live" need BlueRetroTC firmware.
	 */
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { onDestroy } from 'svelte';
	import { GameId } from '$lib/components';
	import { btnList, labelName, maxMainInput, maxMax, maxThres, turboMask, scaling as scalingOptions, diagScaling } from '$lib/constants';
	import { isFullyInitialized, deviceConfig } from '$lib/stores';
	import { getService, getCharacteristic, toaster, writeInputConfig } from '$lib/utilities';
	import { withGatt } from '$lib/utilities/gattLock';
	import { cfg_cmd_get_tc_live, parseLive, systems, labelFor, emptyState, type LiveState } from '$lib/tester/live';
	import { hardwareInfo } from '$lib/tester/hardware';
	import PadView from '$lib/tester/PadView.svelte';
	import {
		type MapEntry,
		type AssignMode,
		parseConfig,
		serializeConfig,
		isManaged,
		sourcesOf,
		assignImpact,
		assign,
		clearButton,
		resetButton,
		resetAll,
		changes,
		newEntry,
		CB_BASE,
		KBM_MAX
	} from '$lib/mapping/model';
	import { cfg_cmd_get_tc_src, parseSource, pressedBits, controllerColumn, controllerTitle, type SourceState } from '$lib/mapping/source';
	import { probeHotspots, stateFor, type Hotspots } from '$lib/mapping/hotspots';
	import { ProgressRing } from '@skeletonlabs/skeleton-svelte';
	import { IconDeviceFloppy, IconArrowBackUp, IconHandFinger, IconPlayerPlay, IconPlayerStop } from '@tabler/icons-svelte';

	const CMD_CHRC = 7;
	const demo = page.url.searchParams.has('demo');

	/* ---------- console and controller ---------- */
	const consoleChoices = [
		{ key: 'gc', name: 'GameCube', view: 'gc', column: 'GameCube' },
		{ key: 'n64', name: 'N64', view: 'n64', column: 'N64' },
		{ key: 'dc', name: 'Dreamcast', view: 'dc', column: 'Dreamcast' },
		{ key: 'pce', name: 'PC Engine / TG-16', view: 'pce', column: 'PCE' },
		{ key: 'pce6', name: 'PC Engine / TG-16 (6 buttons)', view: 'pce', column: 'PCE 6 btns', six: true },
		...Object.values(systems)
			.filter((s) => !s.view)
			.filter((s, i, all) => all.findIndex((o) => o.column == s.column) == i)
			.map((s) => ({ key: s.column, name: s.name, view: 'generic', column: s.column }))
	] as { key: string; name: string; view: string; column: string; six?: boolean }[];

	const byHardwareName: Record<string, string> = {
		GameCube: 'gc',
		N64: 'n64',
		Dreamcast: 'dc',
		'PC Engine / TG-16': 'pce'
	};

	let consoleSel = $state('auto');
	let controllerSel = $state('auto');
	let consoleLive = $state<LiveState | undefined>(demo ? { ...emptyState(), systemId: 18 } : undefined);

	const autoConsoleKey = $derived.by(() => {
		if (consoleLive) {
			const sys = systems[consoleLive.systemId];
			if (sys?.view == 'pce') return consoleLive.devMode == 1 ? 'pce6' : 'pce';
			if (sys?.view) return sys.view;
			if (sys) return sys.column;
		}
		const hw = hardwareInfo($deviceConfig?.appName, $deviceConfig?.appVersion);
		return (hw.system && byHardwareName[hw.system]) || 'gc';
	});
	const consoleInfo = $derived(consoleChoices.find((c) => c.key == (consoleSel == 'auto' ? autoConsoleKey : consoleSel)) ?? consoleChoices[0]);

	/* ---------- input config ---------- */
	let input = $state(0);
	let entries = $state<MapEntry[]>([]);
	let savedSnapshot = $state('');
	let loading = $state(false);
	let saving = $state(false);
	let loaded = $state(false);
	let gameId: string = $state('');
	let configType: ControllerConfigType = $state('global');
	/* Switching between global and per-game config changes what the adapter holds: read it again */
	let lastConfigType = 'global';
	$effect(() => {
		if (configType != lastConfigType) {
			lastConfigType = configType;
			if (loaded && !demo) load();
		}
	});
	const dirty = $derived(loaded && JSON.stringify(entries) != savedSnapshot);

	/* ---------- the controller on this input ---------- */
	let src = $state<SourceState | undefined>(undefined);
	let srcSupported = $state<boolean | undefined>(demo ? true : undefined);
	const autoController = $derived(controllerColumn(src));
	const controllerCol = $derived(controllerSel == 'auto' ? autoController ?? 'Default' : controllerSel);
	const controllerIdx = $derived(Math.max(0, labelName.indexOf(controllerCol)));

	const genericNames = [
		'Left stick left', 'Left stick right', 'Left stick down', 'Left stick up',
		'Right stick left', 'Right stick right', 'Right stick down', 'Right stick up',
		'D-pad left', 'D-pad right', 'D-pad down', 'D-pad up',
		'Right D-pad left', 'Right D-pad right', 'Right D-pad down', 'Right D-pad up',
		'Face left', 'Face right', 'Face bottom', 'Face top',
		'Menu (Start)', 'Select', 'Home', 'Capture',
		'Left trigger (analog)', 'Left shoulder', 'Left trigger click', 'Left stick click',
		'Right trigger (analog)', 'Right shoulder', 'Right trigger click', 'Right stick click'
	];

	const ctrlLabel = (bit: number) => {
		const l = controllerIdx > 0 ? (btnList[bit]?.[controllerIdx] ?? '').replace(/^\*+/, '') : '';
		return l || genericNames[bit] || `Button ${bit}`;
	};
	const consoleLabel = (bit: number) => labelFor(consoleInfo.column, bit) || genericNames[bit] || `Button ${bit}`;

	/* Console buttons this console has. "**" entries are adapter functions (toggles), not
	 * buttons; ids with the same name are one console button (GameCube Z, N64 C-buttons). */
	const consoleColIdx = $derived(Math.max(0, labelName.indexOf(consoleInfo.column)));
	const consoleBits = $derived(
		Array.from({ length: 32 }, (_, b) => b).filter((b) => {
			const raw = btnList[b]?.[consoleColIdx] ?? '';
			return raw != '' && !raw.startsWith('**');
		})
	);
	const consoleGroups = $derived.by(() => {
		const byName = new Map<string, number[]>();
		for (const b of consoleBits) {
			const name = consoleLabel(b);
			byName.set(name, [...(byName.get(name) ?? []), b]);
		}
		return [...byName.values()];
	});
	const groupOf = (bit: number) => consoleGroups.find((g) => g.includes(bit)) ?? [bit];
	/* Controller buttons the controller has */
	const controllerBits = $derived(
		Array.from({ length: 32 }, (_, b) => b).filter((b) => controllerIdx == 0 || (btnList[b]?.[controllerIdx] ?? '') != '')
	);

	/* ---------- picture and click areas ---------- */
	let hs = $state<Hotspots | undefined>(undefined);
	$effect(() => {
		const { view, column, six } = consoleInfo;
		const bits = consoleBits;
		let cancelled = false;
		hs = undefined;
		probeHotspots(view, column, !!six, bits).then((r) => {
			if (!cancelled) hs = r;
		});
		return () => {
			cancelled = true;
		};
	});
	const hotspotList = $derived(
		hs
			? Array.from(hs.boxes.entries())
					.flatMap(([bit, boxes]) => boxes.map((b) => ({ bit, ...b })))
					.sort((a, b) => b.w * b.h - a.w * a.h) /* small areas on top */
			: []
	);

	let selected = $state<number | undefined>(undefined);
	let hovered = $state<number | undefined>(undefined);

	/* ---------- live test ---------- */
	let testing = $state(false);
	let testState: LiveState = $state(emptyState());
	const shown = $derived(
		testing ? testState : stateFor(selected != undefined ? groupOf(selected) : hovered != undefined ? groupOf(hovered) : [])
	);

	/* ---------- reading and writing ---------- */
	const readRecursive = async (
		config: Uint8Array,
		inputCtrl: Uint16Array,
		ctrl: BluetoothRemoteGATTCharacteristic,
		data: BluetoothRemoteGATTCharacteristic
	): Promise<Uint8Array> => {
		await ctrl.writeValue(inputCtrl);
		const value = await data.readValue();
		config.set(new Uint8Array(value.buffer), inputCtrl[1]);
		if (value.byteLength == 512) {
			inputCtrl[1] += 512;
			return readRecursive(config, inputCtrl, ctrl, data);
		}
		return config;
	};

	const readSource = (chrc: BluetoothRemoteGATTCharacteristic) =>
		withGatt(async () => {
			await chrc.writeValue(new Uint8Array([cfg_cmd_get_tc_src, input]));
			return parseSource(await chrc.readValue());
		});

	const load = async () => {
		selected = undefined;
		pending = undefined;
		stopListening();
		if (demo) {
			entries = resetAll([], 0).map((e) => ({ ...e, dstId: input }));
			savedSnapshot = JSON.stringify(entries);
			loaded = true;
			src = { port: input, connected: true, btType: 3, btSubtype: 7, vid: 0x054c, pid: 0x0ce6, pressed: [0, 0, 0, 0] };
			return;
		}
		loading = true;
		try {
			const serv = await getService();
			const config = await withGatt(async () => {
				const ctrl = await getCharacteristic(serv, 4);
				const data = await getCharacteristic(serv, 5);
				return readRecursive(new Uint8Array(2051), new Uint16Array([input, 0]), ctrl, data);
			});
			entries = parseConfig(config);
			savedSnapshot = JSON.stringify(entries);
			loaded = true;
			const chrc = await getCharacteristic(serv, CMD_CHRC);
			const s = await readSource(chrc);
			srcSupported = !!s;
			src = s;
			if (!consoleLive) {
				consoleLive = await withGatt(async () => {
					await chrc.writeValue(new Uint8Array([cfg_cmd_get_tc_live, input]));
					return parseLive(await chrc.readValue());
				});
			}
		} catch (e) {
			console.log('reading the mapping failed', e);
			toaster.error({ title: `Couldn't read the mapping for controller ${input + 1}` });
		}
		loading = false;
	};

	const save = async () => {
		saving = true;
		try {
			if (!demo) {
				const serv = await getService();
				const cfg = serializeConfig(entries);
				await withGatt(() => writeInputConfig(input, cfg, serv));
			}
			savedSnapshot = JSON.stringify(entries);
			toaster.success({ title: 'Mapping saved' });
		} catch (e) {
			console.log('saving the mapping failed', e);
			toaster.error({ title: 'There was an error saving the mapping' });
		}
		saving = false;
	};

	const discard = () => {
		entries = JSON.parse(savedSnapshot);
		pending = undefined;
	};

	let started = false;
	$effect(() => {
		if (!started && (demo || $isFullyInitialized)) {
			started = true;
			load();
		}
	});

	const changeInput = () => {
		stopTest();
		if (dirty && !confirm('You have unsaved changes for this controller. Switch anyway and lose them?')) return;
		load();
	};

	/* ---------- editing ---------- */
	let pending = $state<{ group: number[]; src: number; oldSources: number[]; otherJobs: number[] } | undefined>(undefined);

	const choose = (srcBit: number) => {
		if (selected == undefined) return;
		const group = groupOf(selected);
		const impact = assignImpact(entries, input, group, srcBit);
		if (impact.otherJobs.length == 0) {
			entries = assign(entries, input, group, srcBit, 'move');
			pending = undefined;
		} else {
			pending = { group, src: srcBit, ...impact };
		}
	};

	const confirmAssign = (mode: AssignMode) => {
		if (!pending) return;
		entries = assign(entries, input, pending.group, pending.src, mode);
		pending = undefined;
	};

	const names = (bits: number[], label: (b: number) => string) =>
		bits.length ? [...new Set(bits.map(label))].join(' + ') : 'nothing';

	const selGroup = $derived(selected != undefined ? groupOf(selected) : []);
	const currentSources = $derived(sourcesOf(entries, input, selGroup));
	const feeding = $derived(entries.map((e, i) => ({ e, i })).filter(({ e }) => isManaged(e, input) && selGroup.includes(e.dst)));
	const changeList = $derived(changes(entries, input, consoleGroups));
	const otherChanges = $derived(
		changes(
			entries,
			input,
			Array.from({ length: KBM_MAX }, (_, i) => i)
				.filter((b) => !consoleBits.includes(b))
				.map((b) => [b])
		).length
	);
	const otherPorts = $derived(entries.filter((e) => e.dst < CB_BASE && e.dstId != input).length);

	const updateEntry = (i: number, patch: Partial<MapEntry>) => {
		entries = entries.map((e, j) => (j == i ? { ...e, ...patch } : e));
	};

	/* ---------- press a button to assign ---------- */
	let listening = $state(false);
	let listenToken = 0;
	/* Prefer real buttons over a stick that moved a little while pressing */
	const priority = (b: number) => (b < 8 ? 2 : b == 24 || b == 28 ? 1 : 0);

	const listen = async () => {
		if (selected == undefined) return;
		stopTest();
		const token = ++listenToken;
		listening = true;
		if (demo) {
			setTimeout(() => {
				if (token == listenToken && listening) {
					listening = false;
					choose(17); /* pretend Circle was pressed */
				}
			}, 1500);
			return;
		}
		try {
			const serv = await getService();
			const chrc = await getCharacteristic(serv, CMD_CHRC);
			const first = await readSource(chrc);
			if (!first) {
				srcSupported = false;
				listening = false;
				return;
			}
			const held = new Set(pressedBits(first)); /* ignore what was already held */
			const deadline = performance.now() + 15000;
			while (listening && token == listenToken && performance.now() < deadline) {
				const s = await readSource(chrc);
				if (!s) break;
				src = s;
				for (const b of [...held]) if (!pressedBits(s).includes(b)) held.delete(b);
				const fresh = pressedBits(s).filter((b) => !held.has(b) && b < 32);
				if (fresh.length) {
					/* give simultaneous bits (trigger + its click) a moment to show up */
					await new Promise((r) => setTimeout(r, 120));
					const again = await readSource(chrc);
					const all = again ? pressedBits(again).filter((b) => !held.has(b) && b < 32) : fresh;
					const pick = (all.length ? all : fresh).sort((a, b) => priority(a) - priority(b) || a - b)[0];
					listening = false;
					choose(pick);
					return;
				}
				await new Promise((r) => setTimeout(r, 50));
			}
		} catch (e) {
			console.log('listening for a button failed', e);
			toaster.error({ title: 'Lost the connection while waiting for a button' });
		}
		if (token == listenToken) listening = false;
	};

	const stopListening = () => {
		listening = false;
		listenToken++;
	};

	/* ---------- try it live ---------- */
	let testToken = 0;
	const startTest = async () => {
		stopListening();
		selected = undefined;
		const token = ++testToken;
		testing = true;
		if (demo) {
			let t = 0;
			const timer = setInterval(() => {
				if (!testing || token != testToken) return clearInterval(timer);
				t++;
				testState = stateFor([[18, 16, 19, 17, 11, 0][Math.floor(t / 8) % 6]]);
			}, 60);
			return;
		}
		try {
			const serv = await getService();
			const chrc = await getCharacteristic(serv, CMD_CHRC);
			while (testing && token == testToken) {
				const t0 = performance.now();
				const s = await withGatt(async () => {
					await chrc.writeValue(new Uint8Array([cfg_cmd_get_tc_live, input]));
					return parseLive(await chrc.readValue());
				});
				if (!s) break;
				testState = s;
				const wait = 40 - (performance.now() - t0);
				if (wait > 0) await new Promise((r) => setTimeout(r, wait));
			}
		} catch (e) {
			console.log('live test stopped', e);
		}
		if (token == testToken) testing = false;
	};
	const stopTest = () => {
		testing = false;
		testToken++;
	};

	const pick = (bit: number) => {
		stopTest();
		stopListening();
		pending = undefined;
		const primary = groupOf(bit)[0];
		selected = selected == primary ? undefined : primary;
	};

	const onKey = (e: KeyboardEvent) => {
		if (e.key == 'Escape') {
			if (listening) stopListening();
			else if (pending) pending = undefined;
			else selected = undefined;
		}
	};

	onDestroy(() => {
		stopListening();
		stopTest();
	});
</script>

<svelte:window onkeydown={onKey} />

<GameId bind:gameId bind:configType />

<div class="flex flex-col gap-4">
	<div class="flex flex-col gap-1">
		<h2 class="h3">Remap Buttons</h2>
		<p class="text-sm opacity-75">
			Click a button on the {consoleInfo.name} controller, then press the button on your controller that should do it.
		</p>
	</div>

	<div class="flex flex-col md:flex-row gap-4">
		<label class="label">
			<span>Controller slot</span>
			<select class="select" bind:value={input} onchange={changeInput} disabled={saving}>
				{#each { length: maxMainInput } as _, i}
					<option value={i}>{i + 1}</option>
				{/each}
			</select>
		</label>
		<label class="label">
			<span>Your controller</span>
			<select class="select" bind:value={controllerSel}>
				<option value="auto">Detect ({src?.connected ? controllerTitle(src) : 'not connected'})</option>
				{#each labelName.slice(1) as name}
					<option value={name}>{name}</option>
				{/each}
			</select>
		</label>
		<label class="label">
			<span>Console</span>
			<select class="select" bind:value={consoleSel} onchange={() => (selected = undefined)}>
				<option value="auto">Detect ({consoleChoices.find((c) => c.key == autoConsoleKey)?.name})</option>
				{#each consoleChoices as c}
					<option value={c.key}>{c.name}</option>
				{/each}
			</select>
		</label>
	</div>

	{#if demo}<span class="badge preset-filled-warning-500 self-start">Demo data, nothing is sent to an adapter</span>{/if}

	{#if !demo && !$isFullyInitialized}
		<div class="card preset-tonal-warning p-4">Connect to your BlueRetro adapter first.</div>
	{:else if loading && !loaded}
		<div class="flex items-center gap-3"><ProgressRing classes="w-6 h-6" value={null} /> Reading the mapping…</div>
	{:else if loaded}
		<div class="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
			<!-- Picture -->
			<div class="card preset-tonal-surface p-4 flex flex-col items-center gap-3">
				<div class="relative w-full max-w-xl">
					<PadView s={shown} view={consoleInfo.view} column={consoleInfo.column} sixButton={!!consoleInfo.six} />
					{#if hs && !testing}
						<svg viewBox={hs.viewBox} class="absolute inset-0 w-full h-full" role="group" aria-label="Console buttons">
							{#each hotspotList as h}
								<rect
									x={h.x - 6}
									y={h.y - 6}
									width={h.w + 12}
									height={h.h + 12}
									rx="12"
									fill="transparent"
									stroke={selected == groupOf(h.bit)[0] ? 'var(--color-primary-500)' : hovered != undefined && groupOf(hovered)[0] == groupOf(h.bit)[0] ? '#ffffffaa' : 'transparent'}
									stroke-width={selected == groupOf(h.bit)[0] ? 8 : 5}
									stroke-dasharray={selected == groupOf(h.bit)[0] ? undefined : '14 10'}
									vector-effect="non-scaling-stroke"
									class="cursor-pointer"
									role="button"
									tabindex="-1"
									aria-label={consoleLabel(h.bit)}
									onclick={() => pick(h.bit)}
									onkeydown={(e) => e.key == 'Enter' && pick(h.bit)}
									onpointerenter={() => (hovered = h.bit)}
									onpointerleave={() => (hovered = hovered == h.bit ? undefined : hovered)}
								>
									<title>{consoleLabel(h.bit)}: {names(sourcesOf(entries, input, groupOf(h.bit)), ctrlLabel)}</title>
								</rect>
							{/each}
						</svg>
					{/if}
				</div>
				<!-- Every console button as a chip too: sticks' directions, and buttons hidden under the controller -->
				<div class="flex flex-wrap justify-center gap-1">
					{#each consoleGroups as g}
						{@const bit = g[0]}
						{@const changed = changeList.some((c) => c.group[0] == bit)}
						<button
							type="button"
							class="chip {selected == bit ? 'preset-filled-primary-500' : changed ? 'preset-tonal-tertiary' : 'preset-outlined-surface-500'}"
							onclick={() => pick(bit)}
							onpointerenter={() => (hovered = bit)}
							onpointerleave={() => (hovered = hovered == bit ? undefined : hovered)}
						>
							{consoleLabel(bit)}{changed ? ' •' : ''}
						</button>
					{/each}
				</div>
				<div class="flex gap-2">
					{#if testing}
						<button type="button" class="btn preset-tonal" onclick={stopTest}><IconPlayerStop size={18} /> Stop</button>
						<span class="text-sm opacity-75 self-center">Press buttons on your controller: the picture shows what the console gets.</span>
					{:else}
						<button
							type="button"
							class="btn preset-tonal"
							onclick={startTest}
							disabled={srcSupported === false && !demo}
							title={srcSupported === false ? 'Needs BlueRetroTC firmware' : undefined}
						>
							<IconPlayerPlay size={18} /> Try it live
						</button>
						{#if dirty}<span class="text-xs opacity-60 self-center">Save first: the adapter uses the saved mapping.</span>{/if}
					{/if}
				</div>
			</div>

			<!-- Panel -->
			<div class="flex flex-col gap-4">
				{#if selected != undefined}
					<div class="card preset-outlined-primary-500 p-4 flex flex-col gap-3">
						<div class="flex justify-between items-start gap-2">
							<div>
								<div class="text-xs uppercase opacity-60">{consoleInfo.name} button</div>
								<div class="h4">{consoleLabel(selected)}</div>
							</div>
							<button type="button" class="btn btn-sm preset-tonal" onclick={() => (selected = undefined)}>Close</button>
						</div>
						<div>
							Done by <strong>{names(currentSources, ctrlLabel)}</strong> on your controller
						</div>

						{#if pending}
							<div class="card preset-tonal-tertiary p-3 flex flex-col gap-2 text-sm">
								<div>
									<strong>{ctrlLabel(pending.src)}</strong> already does
									<strong>{names(pending.otherJobs, consoleLabel)}</strong>. What should happen to that?
								</div>
								{#if pending.oldSources.length}
									<button type="button" class="btn btn-sm preset-filled-primary-500 justify-start text-left whitespace-normal" onclick={() => confirmAssign('swap')}>
										Swap: {names(pending.oldSources, ctrlLabel)} does {names(pending.otherJobs, consoleLabel)} instead
									</button>
								{/if}
								<button type="button" class="btn btn-sm preset-tonal justify-start text-left whitespace-normal" onclick={() => confirmAssign('move')}>
									Move: {names(pending.otherJobs, consoleLabel)} is left with no button
								</button>
								<button type="button" class="btn btn-sm preset-tonal justify-start text-left whitespace-normal" onclick={() => confirmAssign('both')}>
									Both: {ctrlLabel(pending.src)} does {consoleLabel(pending.group[0])} and {names(pending.otherJobs, consoleLabel)}
								</button>
								<button type="button" class="btn btn-sm" onclick={() => (pending = undefined)}>Cancel</button>
							</div>
						{:else if listening}
							<div class="card preset-tonal-primary p-3 flex items-center gap-3">
								<ProgressRing classes="w-6 h-6" value={null} />
								<span class="flex-1">Press the button on your controller now…</span>
								<button type="button" class="btn btn-sm" onclick={stopListening}>Cancel</button>
							</div>
						{:else}
							<button
								type="button"
								class="btn preset-filled-primary-500 w-full whitespace-normal h-auto py-2"
								onclick={listen}
								disabled={!srcSupported || !src?.connected}
							>
								<IconHandFinger size={18} /> Press a button on your controller
							</button>
							{#if srcSupported === false}
								<p class="text-xs opacity-60">Pressing to assign needs BlueRetroTC firmware. Pick the button from the list instead.</p>
							{:else if src && !src.connected}
								<p class="text-xs opacity-60">No controller is connected to slot {input + 1}. Pick the button from the list instead.</p>
							{/if}
							<label class="label">
								<span>Or pick it</span>
								<select
									class="select"
									value=""
									onchange={(e) => {
										const v = (e.currentTarget as HTMLSelectElement).value;
										if (v !== '') choose(Number(v));
										(e.currentTarget as HTMLSelectElement).value = '';
									}}
								>
									<option value="" selected>Choose a controller button…</option>
									{#each controllerBits as b}
										<option value={b}>{ctrlLabel(b)}</option>
									{/each}
								</select>
							</label>
							<div class="flex flex-wrap gap-2">
								<button type="button" class="btn btn-sm preset-tonal" onclick={() => (entries = resetButton(entries, input, selGroup))}>
									Default ({names(selGroup, ctrlLabel)})
								</button>
								<button type="button" class="btn btn-sm preset-tonal" onclick={() => (entries = clearButton(entries, input, selGroup))}>
									No button
								</button>
							</div>
						{/if}

						{#if feeding.length}
							<details class="text-sm">
								<summary class="cursor-pointer opacity-75">Fine-tuning (turbo, analog, deadzone)</summary>
								{#each feeding as { e, i } (i)}
									<div class="flex flex-col gap-2 mt-3 border-t border-surface-500/30 pt-3">
										{#if feeding.length > 1}<div class="font-bold">From {ctrlLabel(e.src)}</div>{/if}
										<label class="label">
											<span>Turbo</span>
											<select class="select" value={e.turbo} onchange={(ev) => updateEntry(i, { turbo: Number((ev.currentTarget as HTMLSelectElement).value) })}>
												{#each Object.entries(turboMask) as [name, value]}
													<option value={value}>{name}</option>
												{/each}
											</select>
										</label>
										<label class="label">
											<span>Analog max: {e.max}%</span>
											<input class="input" type="range" min="0" max={maxMax} step="5" value={e.max} oninput={(ev) => updateEntry(i, { max: Number((ev.currentTarget as HTMLInputElement).value) })} />
										</label>
										<label class="label">
											<span>Press point (stick or trigger used as a button): {e.threshold}%</span>
											<input class="input" type="range" min="0" max={maxThres} step="5" value={e.threshold} oninput={(ev) => updateEntry(i, { threshold: Number((ev.currentTarget as HTMLInputElement).value) })} />
										</label>
										<label class="label">
											<span>Deadzone: {(e.deadzone / 100).toFixed(2)}%</span>
											<input class="input" type="range" min="0" max={maxMax} step="5" value={e.deadzone} oninput={(ev) => updateEntry(i, { deadzone: Number((ev.currentTarget as HTMLInputElement).value) })} />
										</label>
										<div class="grid grid-cols-2 gap-2">
											<label class="label">
												<span>Scaling</span>
												<select class="select" value={e.scaling} onchange={(ev) => updateEntry(i, { scaling: Number((ev.currentTarget as HTMLSelectElement).value) })}>
													{#each scalingOptions as name, k}<option value={k}>{name}</option>{/each}
												</select>
											</label>
											<label class="label">
												<span>Diagonal scaling</span>
												<select class="select" value={e.diagonal} onchange={(ev) => updateEntry(i, { diagonal: Number((ev.currentTarget as HTMLSelectElement).value) })}>
													{#each diagScaling as name, k}<option value={k}>{name}</option>{/each}
												</select>
											</label>
										</div>
										<button type="button" class="btn btn-sm preset-tonal self-start" onclick={() => updateEntry(i, { ...newEntry(e.src, e.dst, e.dstId) })}>
											Default settings
										</button>
									</div>
								{/each}
							</details>
						{/if}
					</div>
				{/if}

				<div class="card preset-tonal-surface p-4 flex flex-col gap-2">
					<div class="flex justify-between items-center">
						<div class="font-bold">Your changes{changeList.length ? ` (${changeList.length})` : ''}</div>
						{#if changeList.length || otherChanges}
							<button type="button" class="btn btn-sm preset-tonal" onclick={() => { entries = resetAll(entries, input); selected = undefined; pending = undefined; }}>
								Reset all to default
							</button>
						{/if}
					</div>
					{#if changeList.length == 0}
						<p class="text-sm opacity-75">Everything is on the default layout.</p>
					{/if}
					{#each changeList as c (c.group[0])}
						<div class="flex items-center gap-2 text-sm">
							<button type="button" class="flex-1 text-left hover:underline" onclick={() => pick(c.group[0])}>
								<strong>{consoleLabel(c.group[0])}</strong> ← {names(c.sources, ctrlLabel)}
								{#if c.tuned}<span class="badge preset-tonal-tertiary ml-1">tuned</span>{/if}
							</button>
							<button type="button" class="btn-icon btn-icon-sm" title="Back to default" aria-label="Back to default" onclick={() => (entries = resetButton(entries, input, c.group))}>
								<IconArrowBackUp size={16} />
							</button>
						</div>
					{/each}
					{#if otherChanges || otherPorts}
						<p class="text-xs opacity-60">
							Also {otherChanges ? `${otherChanges} change${otherChanges > 1 ? 's' : ''} to buttons this console doesn't have` : ''}{otherChanges && otherPorts ? ' and ' : ''}{otherPorts ? `${otherPorts} entr${otherPorts > 1 ? 'ies' : 'y'} sending to another console port` : ''}.
							See <a class="anchor" href="{base}/controller/buttons/advanced">Advanced Mapping</a>.
						</p>
					{/if}
				</div>

				<div class="flex flex-wrap gap-2 items-center">
					<button type="button" class="btn preset-filled flex-row gap-2" onclick={save} disabled={!dirty || saving}>
						{#if saving}Saving<ProgressRing classes="w-5 h-5" value={null} />{:else}<IconDeviceFloppy size={18} /> Save mapping{/if}
					</button>
					<button type="button" class="btn preset-tonal" onclick={discard} disabled={!dirty || saving}>Discard changes</button>
					{#if dirty}<span class="text-sm opacity-75">Not saved yet</span>{/if}
				</div>
				<p class="text-xs opacity-60">
					Every entry, port routing and shortcut combo: <a class="anchor" href="{base}/controller/buttons/advanced">Advanced Mapping</a>.
				</p>
			</div>
		</div>
	{/if}
</div>
