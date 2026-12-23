<script lang="ts">
	import '../app.css';
	import { Toaster, Modal } from '@skeletonlabs/skeleton-svelte';
	import {
		IconBrandGithub,
		IconBrandDiscord,
		IconMenu2,
		IconBluetoothConnected,
		IconDownload
	} from '@tabler/icons-svelte';
	import { deviceConfig, device, service, latestVersion, isFullyInitialized, firmwareUpdating } from '$lib/stores';
	import { beforeNavigate } from '$app/navigation';
	import { NavigationMenu, ActivityProgress } from '$lib/components';
	import { getService, toaster } from '$lib/utilities';
	import { urlLatestRelease } from '$lib/constants';
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { page } from '$app/state';
	import { onDestroy } from 'svelte';
	import { linkSignal, signalSupported, measureSignalOn } from '$lib/tester/signal';
	import SignalBars from '$lib/tester/SignalBars.svelte';
	import { hardwareInfo } from '$lib/tester/hardware';

	interface Props {
		children?: import('svelte').Snippet;
	}

	let { children }: Props = $props();
	/* Pages with two controller pictures side by side get the full width */
	const widePage = $derived(/\/controller\/(buttons|tester)\/?$/.test(page.url.pathname));

	let isGettingService = $state(false);
	let isDrawerOpen = $state(false);
	let isConnectedModalOpen = $state(false);
	let isIntentionallyDisconnecting = $state(false);
	let cancellationToken: ICancellationToken = $state({ isCanceled: false })

	/* BlueRetroTC: signal strength in the connection box. Measured right after connecting and
	 * then every few seconds, but only on the home page: other pages talk to the adapter
	 * themselves (firmware updates, file transfers) and two Bluetooth operations at once can
	 * break them. The tester measures in its own loop. */
	/* BlueRetroTC: no leaving the page while firmware is being written. In-app links are
	 * cancelled with a reminder; closing or reloading gets the browser's own confirmation
	 * (and a dialog in the desktop app). */
	beforeNavigate(({ cancel, type }) => {
		if (!$firmwareUpdating) return;
		cancel();
		if (type !== 'leave') {
			toaster.warning({ title: 'Firmware update in progress', description: 'Stay on this page until it finishes.' });
		}
	});

	/* Tell the desktop app, so its window close button is blocked too */
	$effect(() => {
		(window as any).blueretroDesktop?.setFirmwareUpdating?.($firmwareUpdating);
	});

	const hw = $derived(hardwareInfo($deviceConfig?.appName, $deviceConfig?.appVersion));
	let measuringSignal = false;
	const refreshSignal = async () => {
		if (measuringSignal || !$service || $signalSupported === false) return;
		measuringSignal = true;
		try {
			await measureSignalOn($service);
		} catch (e) {
			console.log('signal measurement failed', e);
		}
		measuringSignal = false;
	};
	const onHome = () => {
		const p = page.url.pathname.replace(/\/+$/, '');
		return p == base.replace(/\/+$/, '') || p == '';
	};
	const signalTimer = setInterval(() => {
		if ($isFullyInitialized && !isGettingService && onHome()) refreshSignal();
	}, 3000);
	onDestroy(() => clearInterval(signalTimer));

	const unselectDevice = () => {
		linkSignal.set(undefined);
		signalSupported.set(undefined);
		if ($device?.gatt?.connected) {
			$device.gatt.disconnect();
		}
		device.set(undefined);
		deviceConfig.set(undefined);
		service.set(undefined);
	};

	const initializeDevice = async () => {
		isGettingService = true;
		try {
			await getService(0, cancellationToken);
			if(!cancellationToken.isCanceled) {
				toaster.success({ title: 'Successfully connected to the BlueRetro service' });
			}
			
			isGettingService = false;
			linkSignal.set(undefined);
			signalSupported.set(undefined);
			refreshSignal();
		} catch (error) {
			console.log('Error initializing device', error);
			if(!cancellationToken.isCanceled) {
				toaster.error({
					title: 'Error initializing connection to BlueRetro device',
					description: error instanceof Error ? error.message : String(error)
				});
			}
			isGettingService = false;
		}
	};

	onMount(async () => {
		if (urlLatestRelease) {
			const response = await fetch(urlLatestRelease);
			const json = await response.json();
			latestVersion.set(json.tag_name);
		}
	});

	let upgradeAvailable = $derived($latestVersion && $deviceConfig?.appVersion?.indexOf($latestVersion) == -1);

	const onMenuClick = () => {
		isDrawerOpen = true;
	};

	const onSwitchDeviceClick = async () => {
		isIntentionallyDisconnecting = true;
		cancellationToken.isCanceled = false;
		unselectDevice();
		await initializeDevice();
		isConnectedModalOpen = false;
	};

	const onDisconnectClick = async () => {
		isIntentionallyDisconnecting = true;
		cancellationToken.isCanceled = false;
		unselectDevice();
		isConnectedModalOpen = false;
	};

	const onDisconnectedListener = async (e: Event) => {
		if(isIntentionallyDisconnecting) {
			isIntentionallyDisconnecting = false;
		} else if(!isIntentionallyDisconnecting && $isFullyInitialized) {
			toaster.error({ title: 'The connection to the BlueRetro device was lost. Attempting to reestablish a connection' });
			deviceConfig.set(undefined);
			service.set(undefined);
			await initializeDevice();
		}
	}

	const onConnectCancelClick = () => {
		cancellationToken.isCanceled = true;
		unselectDevice();
		isGettingService = false;
	}

	const onSelectDeviceClick = async () => {
		cancellationToken.isCanceled = false;
		await initializeDevice();
	}

	$effect(() => {
		if($isFullyInitialized) {
			$device?.addEventListener('gattserverdisconnected', onDisconnectedListener);
		}
		
	});
</script>

<Modal
	open={isDrawerOpen}
	onOpenChange={(e: any) => (isDrawerOpen = e.open)}
	triggerBase="btn preset-tonal"
	contentBase="bg-surface-100-900 p-4 space-y-4 shadow-xl w-64 h-screen"
	positionerJustify="justify-start"
	positionerAlign=""
	positionerPadding=""
	transitionsPositionerIn={{ x: -480, duration: 200 }}
	transitionsPositionerOut={{ x: -480, duration: 200 }}
>
	{#snippet content()}
		<div class:locked={$firmwareUpdating}><NavigationMenu onItemSelect={() => (isDrawerOpen = false)} /></div>
	{/snippet}
</Modal>
<!-- App Shell -->
<div class="overflow-hidden h-dvh flex flex-col">
	<!-- App Bar -->
	<header class="preset-filled-surface-100-900 border-bottom p-2 md:p-2 flex flex-row  items-center justify-between">
		<div class="flex flex-row md:gap-4 gap-2 items-center">
			
			<button class="btn md:hidden" onclick={onMenuClick}>
				<IconMenu2 />
			</button>
			<img src="{base}/icon.png" alt="blueretro icon" class="h-9 md:pl-2" />
			<strong class="text-xl">BlueRetroTC</strong>
		</div>
		<div>
			<a
				class="btn-icon"
				href="https://discord.gg/EXqV7W8MtY"
				target="_blank"
				rel="noreferrer"
			>
				<IconBrandDiscord />
			</a>
			<a
				class="btn-icon"
				href="https://github.com/mynameistc/BlueRetroTC"
				target="_blank"
				rel="noreferrer"
			>
				<IconBrandGithub />
			</a>
		</div>
	</header>
	<div class="flex flex-row overflow-hidden flex-1">
		<aside
			class="bg-surface-500/5 md:p-4 sticky top-0 w-64 hidden h-screen md:block"
		>
			<div class:locked={$firmwareUpdating} title={$firmwareUpdating ? 'Locked while firmware updates' : undefined}><NavigationMenu /></div>
		</aside>
		<div class="flex-1 flex flex-col {widePage ? 'max-w-7xl' : 'max-w-2xl'}">
			<div class="p-2 md:p-4 gap-4 flex lg:flex-row flex-col">
				{#if isGettingService}
					<div
						class="flex flex-1 flex-col text-xl font-bold gap-4"
					>
						<div class="flex flex-row justify-center" >
							Connecting...
						</div>
						<ActivityProgress 
							progress={null} 
							onCancelClick={onConnectCancelClick} 
							isDoingSomething={true}
						/>
					</div>
					
				{:else if $deviceConfig && $device}
						<Modal
							open={isConnectedModalOpen}
							onOpenChange={(e: any) => (isConnectedModalOpen = e.open)}
							triggerBase="btn btn preset-tonal border rounded-base border-tertiary-500"
							contentBase="p-4 space-y-4 shadow-xl max-w-screen-sm"
							backdropClasses="backdrop-blur-sm"
						>
							{#snippet trigger()}
								<!-- <button class="btn btn-icon h-10"> -->
								<IconBluetoothConnected class="h-10" />

								<div class="flex flex-col" >
									<div class="flex md:flex-row md:gap-4 flex-col" >
										<div class="flex flex-row gap-1">
											<div class="font-bold"> Connection:</div>
											{$device?.name || '...'} 
										</div>
										<div class="flex flex-row gap-1">
											<div class="font-bold">Version:</div>
											{$deviceConfig?.appVersion || '...'}
										</div>
										{#if hw.hw}
											<div class="flex flex-row gap-1">
												<div class="font-bold">Hardware:</div>
												{hw.hw}{hw.system ? ` · ${hw.system} build` : ''}
											</div>
										{/if}
									</div>
									<div class="flex md:flex-row md:gap-4 flex-col md:justify-center">
										<div class="flex flex-row gap-1">
											<div class="font-bold">Address:</div>
											{$deviceConfig?.bluetoothAddress || '...'}
										</div>
										<div class="flex flex-row gap-1 items-center">
											<div class="font-bold">Signal:</div>
											{#if $signalSupported === false}
												<span class="text-sm opacity-75" title="Flash a BlueRetroTC build from System → Update to see signal strength">needs BlueRetroTC firmware</span>
											{:else}
												<SignalBars rssi={$linkSignal?.conf} />
											{/if}
										</div>
									</div>
								</div>
								<!-- </button> -->
							{/snippet}
							{#snippet content()}
								<div class="card p-4 max-w-sm">
									<div class="grid grid-cols-1 gap-2">
										<button class="btn" onclick={onDisconnectClick} disabled={$firmwareUpdating}>Disconnect</button>
										<button class="btn" onclick={onSwitchDeviceClick} disabled={$firmwareUpdating}>Switch Device</button>
									</div>
									<div class="arrow bg-surface-100-900"></div>
								</div>
							{/snippet}
						</Modal>
						{#if upgradeAvailable}
							<a class="btn preset-tonal-tertiary border rounded-base border-tertiary-500" href="{base}/system/update">
								Upgrade Available!
								<IconDownload class="size-4" />
							</a>
						{/if}
				{:else}
					<div class="flex-col">
						<div class="flex gap-4 items-center">
							<button type="button" class="btn preset-filled-primary-500" onclick={onSelectDeviceClick}>
								Select Device
							</button>
						</div>

						<p class="text-sm">Disconnect all controllers from BlueRetro before connecting.</p>
					</div>
				{/if}
			</div>

			<div class="p-2 md:p-4 flex flex-col gap-4 {widePage ? 'max-w-7xl' : 'max-w-2xl'} overflow-auto flex-1">
				{@render children?.()}
			</div>
		</div>
	</div>
	<!-- Page Route Content -->
</div>

<Toaster {toaster}></Toaster>

<style>
	/* Menu greyed out and unclickable while firmware updates */
	.locked {
		opacity: 0.4;
		pointer-events: none;
		user-select: none;
	}
</style>
