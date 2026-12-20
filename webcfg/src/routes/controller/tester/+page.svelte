<script lang="ts">
	import { isFullyInitialized } from '$lib/stores';
	import { maxOutput } from '$lib/constants';
	import { getService, getCharacteristic } from '$lib/utilities';
	import { withGatt } from '$lib/utilities/gattLock';
	import { page } from '$app/state';
	import { onDestroy } from 'svelte';
	import {
		cfg_cmd_get_tc_live,
		parseLive,
		emptyState,
		systems,
		labelFor,
		controllerName,
		type LiveState
	} from '$lib/tester/live';
	import GcPad from '$lib/tester/GcPad.svelte';
	import N64Pad from '$lib/tester/N64Pad.svelte';
	import DcPad from '$lib/tester/DcPad.svelte';
	import PcePad from '$lib/tester/PcePad.svelte';
	import N64Photo from '$lib/tester/N64Photo.svelte';
	import DcPhoto from '$lib/tester/DcPhoto.svelte';
	import PcePhoto from '$lib/tester/PcePhoto.svelte';
	import GenericPad from '$lib/tester/GenericPad.svelte';
	import SignalBars from '$lib/tester/SignalBars.svelte';
	import { linkSignal, signalSupported, measureSignal } from '$lib/tester/signal';

	const CMD_CHRC = 7;
	const POLL_MS = 40; /* ~25 reads a second at most; the radio is shared with the controller */

	let port = $state(0);
	let viewOverride = $state(page.url.searchParams.get('view') ?? 'auto');
	let live: LiveState = $state(emptyState());
	let running = $state(false);
	let supported: boolean | undefined = $state(undefined);
	let rate = $state(0);
	let error = $state('');

	const demo = page.url.searchParams.has('demo');

	const systemInfo = $derived(systems[live.systemId]);
	const view = $derived(viewOverride != 'auto' ? viewOverride : systemInfo?.view ?? 'generic');
	const column = $derived(
		view == 'gc' ? 'GameCube'
		: view == 'n64' ? 'N64'
		: view == 'dc' ? 'Dreamcast'
		: view == 'pce' ? (live.devMode == 1 ? 'PCE 6 btns' : 'PCE')
		: systemInfo?.column ?? 'Default'
	);
	const pressedLabels = $derived(
		Array.from({ length: 32 }, (_, bit) => bit)
			.filter((bit) => ((live.btns >>> bit) & 1) == 1)
			.map((bit) => labelFor(column, bit) || `bit ${bit}`)
			.filter((l) => !l.startsWith('*'))
	);

	let loopToken = 0;

	const readOnce = (chrc: BluetoothRemoteGATTCharacteristic) =>
		withGatt(async () => {
			await chrc.writeValue(new Uint8Array([cfg_cmd_get_tc_live, port]));
			return parseLive(await chrc.readValue());
		});

	const start = async () => {
		const token = ++loopToken;
		running = true;
		error = '';
		let frames = 0;
		let since = performance.now();
		let lastSignal = 0;
		try {
			const serv = await getService();
			const chrc = await getCharacteristic(serv, CMD_CHRC);
			while (running && token == loopToken) {
				const t0 = performance.now();
				const s = await readOnce(chrc);
				if (!s) {
					supported = false;
					running = false;
					break;
				}
				supported = true;
				live = s;
				frames++;
				/* Signal strength every ~2s, in the same loop so it never overlaps a read */
				if ($signalSupported !== false && performance.now() - lastSignal > 2000) {
					lastSignal = performance.now();
					try {
						await measureSignal(chrc);
					} catch (e) {
						console.log('signal measurement failed', e);
					}
				}
				const now = performance.now();
				if (now - since > 1000) {
					rate = Math.round((frames * 1000) / (now - since));
					frames = 0;
					since = now;
				}
				const wait = POLL_MS - (performance.now() - t0);
				if (wait > 0) await new Promise((r) => setTimeout(r, wait));
			}
		} catch (e) {
			console.log('Live view stopped', e);
			if (token == loopToken) error = 'Lost the connection to the adapter. Reconnect and press Start.';
		}
		if (token == loopToken) running = false;
	};

	const stop = () => {
		running = false;
		loopToken++;
		rate = 0;
	};

	const changePort = () => {
		if (running) {
			stop();
			start();
		}
	};

	/* ?demo animates a fake GameCube pad so the drawings can be checked without hardware */
	let demoTimer: ReturnType<typeof setInterval> | undefined;
	if (demo) {
		let t = 0;
		demoTimer = setInterval(() => {
			t += 0.05;
			const s = emptyState();
			s.systemId = 18;
			s.connected = true;
			s.btType = 3;
			s.btSubtype = 7;
			s.axesMax = [100, 100, 92, 92, 208, 208];
			s.axesMin = [100, 100, 92, 92, 0, 0];
			s.axes = [Math.cos(t) * 90, Math.sin(t) * 90, Math.sin(t * 2) * 60, 0, ((Math.sin(t) + 1) / 2) * 208, 150].map(Math.round);
			const step = Math.floor(t * 2) % 8;
			s.btns = (1 << [18, 16, 17, 19, 20, 9, 25, 30][step]) >>> 0;
			if (s.axes[4] > 190) s.btns |= 1 << 26;
			live = s;
			supported = true;
		}, 50);
	}

	$effect(() => {
		if (!$isFullyInitialized && running) stop();
	});

	onDestroy(() => {
		stop();
		if (demoTimer) clearInterval(demoTimer);
	});

	const canRun = $derived($isFullyInitialized && supported !== false);
</script>

<div class="flex flex-col gap-4 max-w-3xl">
	<h3 class="h3">Controller Tester</h3>
	<p>
		Shows what the console receives on each port: your controller after BlueRetro's mapping,
		drawn as that console's own controller. Use it to check mappings, deadzones and the trigger
		click without loading a game.
	</p>
	<div class="card preset-outlined-surface-500 p-4 text-sm flex flex-col gap-1">
		<b>Connect in this order.</b>
		<span>1. Turn the console on and leave every Bluetooth controller off.</span>
		<span>2. Connect this site with the Bluetooth button.</span>
		<span>3. Turn your controller on and let it reconnect to the adapter.</span>
		<span>4. Press Start below.</span>
		<span class="opacity-75">
			The adapter stops accepting the site once a controller is connected, so the site has to
			connect first. Polling uses some radio time, so you may see a little extra input lag while
			the tester is running. Press Stop when you're done.
		</span>
	</div>

	<div class="flex flex-wrap gap-4 items-end">
		<label class="label w-32">
			<span>Port</span>
			<select class="select" bind:value={port} onchange={changePort} disabled={demo}>
				{#each { length: maxOutput } as _, i}
					<option value={i}>{i + 1}</option>
				{/each}
			</select>
		</label>
		<label class="label w-56">
			<span>Draw as</span>
			<select class="select" bind:value={viewOverride}>
				<option value="auto">Auto ({systemInfo?.name ?? 'from adapter'})</option>
				<option value="gc">GameCube</option>
				<option value="n64">N64</option>
				<option value="dc">Dreamcast</option>
				<option value="pce">TurboGrafx-16</option>
				<option value="generic">Button list</option>
			</select>
		</label>
		{#if running}
			<button type="button" class="btn preset-tonal" onclick={stop}>Stop</button>
		{:else}
			<button type="button" class="btn preset-filled" onclick={start} disabled={!canRun || demo}>Start</button>
		{/if}
	</div>

	{#if $isFullyInitialized && supported === false}
		<div class="card preset-outlined-warning-500 p-4">
			This adapter's firmware has no live view. Flash a current BlueRetroTC build from the Update page.
		</div>
	{/if}
	{#if error}
		<div class="card preset-outlined-error-500 p-4">{error}</div>
	{/if}

	<div class="text-sm flex flex-wrap gap-x-6 gap-y-1">
		<span><b>Console:</b> {systemInfo?.name ?? (live.systemId == 0 ? 'Auto-detect (not known yet)' : `#${live.systemId}`)}</span>
		<span><b>Port {port + 1}:</b> {controllerName(live)}</span>
		{#if running && live.connected && $signalSupported !== false}
			<span class="inline-flex items-center gap-1"><b>Signal:</b>
				<SignalBars rssi={$linkSignal?.ports[port]?.valid ? $linkSignal.ports[port].rssi : undefined} ble={$linkSignal?.ports[port]?.ble ?? false} />
			</span>
		{/if}
		{#if running}<span><b>Updates:</b> {rate}/s</span>{/if}
		{#if demo}<span class="badge preset-filled-warning-500">Demo data</span>{/if}
	</div>

	<div class="card preset-tonal-surface p-4 flex justify-center">
		{#if view == 'gc'}
			<GcPad s={live} />
		{:else if view == 'n64'}
			<N64Photo s={live} />
		{:else if view == 'dc'}
			<DcPhoto s={live} />
		{:else if view == 'pce'}
			{#if live.devMode == 1}
				<PcePad s={live} sixButton />
			{:else}
				<PcePhoto s={live} />
			{/if}
		{:else}
			<GenericPad s={live} {column} />
		{/if}
	</div>

	<p class="text-xs opacity-60">
		Controller pictures: GameCube adapted from
		<a class="anchor" href="https://commons.wikimedia.org/wiki/File:GCController_Layout.svg">GCController_Layout.svg</a>
		by Alphathon (<a class="anchor" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>);
		N64, Dreamcast and TurboGrafx-16 photos by
		<a class="anchor" href="https://commons.wikimedia.org/wiki/User:Evan-Amos">Evan-Amos</a> (public domain),
		via Wikimedia Commons. Brand logos are covered. Not affiliated with Nintendo, Sega or NEC.
	</p>

	<div class="text-sm flex flex-col gap-1 font-mono">
		<span>Pressed: {pressedLabels.length ? pressedLabels.join(', ') : '—'}</span>
		<span>
			Axes (centered, console scale): LX {live.axes[0]} · LY {live.axes[1]} · RX {live.axes[2]} · RY {live.axes[3]} · LT {live.axes[4]} · RT {live.axes[5]}
		</span>
	</div>
</div>
