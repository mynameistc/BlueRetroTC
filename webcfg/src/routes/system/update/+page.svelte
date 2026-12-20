<script lang="ts">
	import {
		cfg_cmd_ota_abort,
		cfg_cmd_ota_end,
		cfg_cmd_ota_start,
		mtu,
	} from '$lib/constants';
	import { device, deviceConfig, service, isFullyInitialized, latestVersion, firmwareUpdating } from '$lib/stores';
	import { onDestroy } from 'svelte';
	import { otaUpdate } from '$lib/ota/otaUpdate';
	import { page } from '$app/state';
	import { FileUpload } from '@skeletonlabs/skeleton-svelte';
	import { toaster, getService, getCharacteristic } from '$lib/utilities';
	import { ActivityProgress } from '$lib/components';
	import { IconUpload, IconX } from '@tabler/icons-svelte';

	
	let isDoingSomething = $state(false);
	let progress = $state(0);
	let isCanceling = false;
	let files: FileList | undefined = $state();
	/* BlueRetroTC: a result that stays on screen, unlike a toast */
	let result: { ok: boolean; text: string } | undefined = $state();
	onDestroy(() => firmwareUpdating.set(false));

	/* ?demo: a fake 10-second update that goes through the same lock, for testing without hardware */
	const demo = page.url.searchParams.has('demo');
	const simulateUpdate = async () => {
		result = undefined;
		isDoingSomething = true;
		firmwareUpdating.set(true);
		for (progress = 0; progress < 100 && !isCanceling; progress += 5) {
			await new Promise((r) => setTimeout(r, 500));
		}
		const ok = !isCanceling;
		isCanceling = false;
		result = ok
			? { ok: true, text: 'Demo update finished (nothing was written).' }
			: { ok: false, text: 'Demo update cancelled.' };
		isDoingSomething = false;
		firmwareUpdating.set(false);
		progress = 0;
	};

	

	let isHw2 =
		$derived(($deviceConfig?.appVersion?.includes('hw2') ?? false) || ($deviceConfig?.appName?.includes('hw2') || false));

	$effect(() => console.log({ isHw2 }));

	/* BlueRetroTC: fast streamed update with verification, falling back to the stock way.
	 * The logic lives in $lib/ota/otaUpdate.ts so it can be tested against a simulated adapter. */
	let speedKBs = $state(0);
	let mode: 'fast' | 'compatible' | undefined = $state();

	const otaWriteFirmware = async (service: BluetoothRemoteGATTService, data: ArrayBuffer) : Promise<boolean> => {
		speedKBs = 0;
		mode = undefined;
		try {
			const cmdChrc = await getCharacteristic(service, 7);
			const dataChrc = await getCharacteristic(service, 8);
			const used = await otaUpdate(cmdChrc, dataChrc, data, Number(mtu), {
				onProgress: (p) => (progress = p),
				onSpeed: (k) => (speedKBs = k),
				onMode: (m) => { mode = m; speedKBs = 0; },
				onFallback: (reason) => {
					console.log('Fast update failed, retrying in compatibility mode:', reason);
					toaster.info({ title: 'Fast update hit a problem', description: 'Retrying the careful way. Nothing was lost.' });
				},
				isCanceled: () => isCanceling
			});
			console.log(`Firmware written (${used} mode)`);
			return true;
		} catch (e) {
			console.log('Firmware update failed', e);
			return false;
		} finally {
			isCanceling = false;
		}
	};

	const onWriteClick = async () => {
		if(files?.length) {
			try {
				result = undefined;
				isDoingSomething = true;
				firmwareUpdating.set(true);
				const serv = await getService();
				const reader = new FileReader();
				reader.onabort = (_) => {
					console.log('File read cancelled');
				};
				reader.onload = async (_) => {
					if (reader.result) {
						var decoder = new TextDecoder('utf-8');
						var header = decoder.decode(reader.result.slice(0, 256) as ArrayBuffer);
						let isNewFirmwareFileHw2 = header.indexOf('hw2') != -1;
						if (isHw2 == isNewFirmwareFileHw2) {
							var success = await otaWriteFirmware(serv, reader.result as ArrayBuffer);

							if(success) {
								toaster.success({ title: 'Success updating firmware'});
								result = { ok: true, text: 'Firmware updated. The adapter restarts on its own; reconnect to check the new version.' };
							} else {
								toaster.error({ title: 'There was an error updating the firmware!'});
								result = { ok: false, text: 'The update did not finish. The adapter is still on its previous firmware, so it is safe to reconnect and try again.' };
							}
							
							device.set(undefined);
						} else {
							toaster.error({ title: 'Hardware and firmware mismatch!'});
							result = { ok: false, text: `This file is for ${isNewFirmwareFileHw2 ? 'HW2' : 'HW1'} hardware but the adapter is ${isHw2 ? 'HW2' : 'HW1'}. Nothing was written.` };
						}
					}

					isDoingSomething = false;
					firmwareUpdating.set(false);
					progress = 0;
					$device?.gatt?.disconnect();
					device.set(undefined);
					deviceConfig.set(undefined);
					service.set(undefined);
				};

				// Read in the image file as a binary string.
				reader.readAsArrayBuffer(files[0]);
			} catch {
				toaster.error({ title: 'There was an error updating the firmware!'});
				result = { ok: false, text: 'The update could not start. Reconnect and try again.' };
				isDoingSomething = false;
				firmwareUpdating.set(false);
				progress = 0;
			}
		}
	};

	const cancelClick = () => {
		isCanceling = true;
	};

	const onFileChange = (details: any) => {
		files = details.acceptedFiles;
	}
	const removeFile = () => {
		files = undefined;
	}
</script>

<p>
	Download BlueRetroTC firmware from the repo's
	<a class="anchor" href="https://github.com/mynameistc/BlueRetroTC/releases/latest">Releases</a> page. Pick the
	<code>.bin</code> for your hardware and system, e.g. <code>BlueRetroTC_v1.0.0_hw2_gamecube.bin</code>.
</p>

<div class="flex md:flex-row gap-4 md:items-center flex-col">
	<div class="flex flex-row items-center gap-4">
		{#if !files?.length}
			<FileUpload
			name="files"
			onFileChange={onFileChange} maxFiles={1}
			disabled={isDoingSomething || !$device}>
			
			<button class="btn preset-tonal-tertiary">
				<IconUpload class="size-4" />
				<span>Select Firmware.bin</span>
			</button>
			</FileUpload>
		{:else}
			<div class="flex flex-row gap-2 items-center">
				<div>
					{files[0].name}
				</div>
				<button
					onclick={removeFile}
					class="btn"
					disabled={isDoingSomething}
				>
					<IconX class="text-red-800 border border-red-800 rounded-md" />
				</button>
			</div>
			 
		{/if}
		
	</div>

	<button
		onclick={onWriteClick}
		class="btn preset-tonal"
		disabled={!$isFullyInitialized || isDoingSomething || !$device || !files?.length}
	>
		Write</button
	>
	{#if demo}
		<button onclick={simulateUpdate} class="btn preset-tonal-warning" disabled={isDoingSomething}>Simulate update (demo)</button>
	{/if}
</div>
{#if isDoingSomething}
	<div class="card preset-outlined-warning-500 p-4 mt-4">
		<b>Updating firmware: {progress}%</b>{#if speedKBs} · {speedKBs} KB/s{/if}{#if mode == 'compatible'} · compatibility mode{/if}.
		Stay on this page and keep the adapter powered until it finishes. Other pages are locked until then.
	</div>
{/if}
<ActivityProgress max={100} onCancelClick={cancelClick} {progress} {isDoingSomething} labelText="Updating..." />
{#if result && !isDoingSomething}
	<div class="card p-4 mt-4 {result.ok ? 'preset-outlined-success-500' : 'preset-outlined-error-500'}">{result.text}</div>
{/if}
