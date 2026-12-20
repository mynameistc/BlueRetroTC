<script lang="ts">
	import { isFullyInitialized } from '$lib/stores';
	import { cfg_cmd_get_tc_cfg, cfg_cmd_set_tc_cfg } from '$lib/constants';
	import { getService, toaster, getCharacteristic } from '$lib/utilities';
	import { withGatt } from '$lib/utilities/gattLock';
	import { ProgressRing } from '@skeletonlabs/skeleton-svelte';

	/* Must match struct tc_cfg in main/adapter/tc_cfg.h */
	const TC_CFG_SIZE = 16;
	const TC_CFG_VERSION = 1;
	const CMD_CHRC = 7;

	const clickModes = [
		{ value: 0, label: 'Follow rumble (stock BlueRetro behavior)' },
		{ value: 1, label: 'Always on' },
		{ value: 2, label: 'Off' }
	];
	const profiles = [
		{
			value: 0,
			label: 'Classic',
			help: "Stock BlueRetro's resistance curve. Resistance builds toward the click point and then eases off."
		},
		{
			value: 1,
			label: 'Snap',
			help: 'The DualSense "weapon" effect. Resistance holds until the click point, then gives way suddenly, closer to how a GameCube trigger clicks into its digital button.'
		}
	];

	let supported: boolean | undefined = $state(undefined);
	let isDoingSomething = $state(false);

	let clickMode = $state(0);
	let profile = $state(0);
	let strength = $state(8);
	let leftFromMapping = $state(true);
	let rightFromMapping = $state(true);
	let leftPos = $state(85);
	let rightPos = $state(85);

	const profileHelp = $derived(profiles.find((p) => p.value == profile)?.help ?? '');

	const sendCmd = async (bytes: Uint8Array) => {
		const serv = await getService();
		const chrc = await getCharacteristic(serv, CMD_CHRC);
		await chrc.writeValue(bytes);
		return chrc;
	};

	const readTcCfg = async (): Promise<DataView | undefined> => {
		const value = await withGatt(async () => {
			const chrc = await sendCmd(new Uint8Array([cfg_cmd_get_tc_cfg]));
			return chrc.readValue();
		});
		/* Stock firmware answers an unknown command with its ABI version, so check the magic */
		if (
			value.byteLength >= TC_CFG_SIZE &&
			value.getUint8(0) == 0x54 /* T */ &&
			value.getUint8(1) == 0x43 /* C */ &&
			value.getUint8(2) == TC_CFG_VERSION
		) {
			return value;
		}
		return undefined;
	};

	const applyFromDevice = (value: DataView) => {
		clickMode = value.getUint8(3);
		profile = value.getUint8(4);
		strength = value.getUint8(5);
		const l = value.getUint8(6);
		const r = value.getUint8(7);
		leftFromMapping = l == 0;
		rightFromMapping = r == 0;
		if (l) leftPos = l;
		if (r) rightPos = r;
	};

	const loadConfig = async () => {
		isDoingSomething = true;
		try {
			const value = await readTcCfg();
			supported = !!value;
			if (value) {
				applyFromDevice(value);
			}
		} catch (error) {
			console.log('Error reading trigger settings', error);
			toaster.error({ title: 'There was an error reading the trigger settings!' });
		}
		isDoingSomething = false;
	};

	const buildConfig = () => {
		const data = new Uint8Array(1 + TC_CFG_SIZE);
		data[0] = cfg_cmd_set_tc_cfg;
		data[1] = 0x54;
		data[2] = 0x43;
		data[3] = TC_CFG_VERSION;
		data[4] = clickMode;
		data[5] = profile;
		data[6] = Math.min(8, Math.max(1, Math.round(strength)));
		data[7] = leftFromMapping ? 0 : Math.min(99, Math.max(1, Math.round(leftPos)));
		data[8] = rightFromMapping ? 0 : Math.min(99, Math.max(1, Math.round(rightPos)));
		return data;
	};

	const saveConfig = async () => {
		isDoingSomething = true;
		try {
			const sent = buildConfig();
			await withGatt(() => sendCmd(sent));
			/* Read back to confirm the adapter accepted and stored it */
			const value = await readTcCfg();
			const accepted = !!value && sent.slice(1).every((b, i) => value.getUint8(i) == b);
			if (accepted) {
				toaster.success({ title: 'Trigger settings saved. Connected DualSense controllers are updated right away.' });
			} else {
				if (value) applyFromDevice(value);
				toaster.error({ title: 'The adapter did not accept these trigger settings.' });
			}
		} catch (error) {
			console.log('Error saving trigger settings', error);
			toaster.error({ title: 'There was an error saving the trigger settings!' });
		}
		isDoingSomething = false;
	};

	const resetDefaults = () => {
		clickMode = 0;
		profile = 0;
		strength = 8;
		leftFromMapping = true;
		rightFromMapping = true;
		leftPos = 85;
		rightPos = 85;
	};

	$effect.pre(() => {
		if ($isFullyInitialized) {
			loadConfig();
		} else {
			supported = undefined;
		}
	});

	const disabled = $derived(!$isFullyInitialized || isDoingSomething || !supported);
</script>

<div class="flex flex-col gap-4 max-w-2xl">
	<h3 class="h3">DualSense Triggers</h3>
	<p>
		Sets the PS5 DualSense trigger "click" that imitates the GameCube's analog-then-digital
		triggers. These settings are for the whole adapter and apply to every DualSense connected to it.
	</p>

	{#if $isFullyInitialized && supported === false}
		<div class="card preset-outlined-warning-500 p-4">
			This adapter is running firmware without the BlueRetroTC trigger settings. Flash a
			BlueRetroTC build from the Update page first. Everything else on this site still works.
		</div>
	{/if}

	<label class="label">
		<span>Trigger click</span>
		<select class="select" bind:value={clickMode} {disabled}>
			{#each clickModes as m}
				<option value={m.value}>{m.label}</option>
			{/each}
		</select>
		<span class="text-sm opacity-75">
			{#if clickMode == 0}
				The click is on only for outputs with rumble enabled on the Output page, as in stock
				BlueRetro.
			{:else if clickMode == 1}
				The click is on whatever the rumble setting, so you can turn rumble off and keep the click.
			{:else}
				No click, even with rumble on.
			{/if}
		</span>
	</label>

	<label class="label">
		<span>Feel</span>
		<select class="select" bind:value={profile} disabled={disabled || clickMode == 2}>
			{#each profiles as p}
				<option value={p.value}>{p.label}</option>
			{/each}
		</select>
		<span class="text-sm opacity-75">{profileHelp}</span>
	</label>

	<label class="label">
		<span>Strength: {strength} {strength == 8 && profile == 0 ? '(stock)' : ''}</span>
		<input
			class="input"
			type="range"
			min="1"
			max="8"
			step="1"
			bind:value={strength}
			disabled={disabled || clickMode == 2}
		/>
	</label>

	{#each [{ name: 'Left trigger (L2)', side: 'l' }, { name: 'Right trigger (R2)', side: 'r' }] as t}
		<fieldset class="flex flex-col gap-2 card preset-outlined-surface-500 p-4">
			<legend class="font-bold px-1">{t.name} click point</legend>
			{#if t.side == 'l'}
				<label class="flex items-center gap-2">
					<input
						class="checkbox"
						type="checkbox"
						bind:checked={leftFromMapping}
						disabled={disabled || clickMode == 2}
					/>
					<span>Use the button mapping's threshold</span>
				</label>
				{#if !leftFromMapping}
					<label class="label">
						<span>Click at {leftPos}% of travel</span>
						<input
							class="input"
							type="range"
							min="1"
							max="99"
							bind:value={leftPos}
							disabled={disabled || clickMode == 2}
						/>
					</label>
				{/if}
			{:else}
				<label class="flex items-center gap-2">
					<input
						class="checkbox"
						type="checkbox"
						bind:checked={rightFromMapping}
						disabled={disabled || clickMode == 2}
					/>
					<span>Use the button mapping's threshold</span>
				</label>
				{#if !rightFromMapping}
					<label class="label">
						<span>Click at {rightPos}% of travel</span>
						<input
							class="input"
							type="range"
							min="1"
							max="99"
							bind:value={rightPos}
							disabled={disabled || clickMode == 2}
						/>
					</label>
				{/if}
			{/if}
		</fieldset>
	{/each}

	<p class="text-sm opacity-75">
		With "Use the button mapping's threshold", the trigger needs two mappings, as in stock
		BlueRetro: one to the GameCube analog trigger and one to the digital L/R button. The click
		sits at the digital button's threshold. The "Default Gamepad" preset sets this up. A fixed
		percentage works with any mapping. The click needs the GameCube firmware build: the universal
		build doesn't know the console until it detects it and skips the click.
	</p>

	<div class="flex flex-row gap-4">
		<button
			{disabled}
			onclick={saveConfig}
			type="button"
			class="btn preset-filled flex flex-row gap-4"
		>
			Save
			{#if $isFullyInitialized && isDoingSomething}
				<ProgressRing classes="w-6 h-6" value={null} />
			{/if}
		</button>
		<button {disabled} onclick={resetDefaults} type="button" class="btn preset-tonal">
			Reset to stock
		</button>
	</div>
</div>
