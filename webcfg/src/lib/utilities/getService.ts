import { brUuid, maxConnectRetries } from '$lib/constants';
import { device, deviceConfig, service } from '$lib/stores';
import { get } from 'svelte/store';
import { getDevice } from './getDevice';
import { getDeviceConfiguration } from './getConfiguration';

/* BlueRetroTC: remember why connecting failed so the error message can say */
let lastError = '';
const describe = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

/* BlueRetroTC: a Bluetooth step that never answers becomes an error (and a retry) instead of
 * "Connecting..." forever */
const CONNECT_TIMEOUT_MS = 12000;
const withTimeout = <T>(p: Promise<T> | undefined, label: string, ms = CONNECT_TIMEOUT_MS): Promise<T> =>
    new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
        Promise.resolve(p).then(
            (v) => { clearTimeout(t); resolve(v as T); },
            (e) => { clearTimeout(t); reject(e); }
        );
    });

const getGattService = async (
    device: BluetoothDevice,
    retry: number = 0,
    cancellationToken?: ICancellationToken
): Promise<BluetoothRemoteGATTService | undefined> => {

    if (retry < maxConnectRetries && !cancellationToken?.isCanceled) {
        try {
            if (!device.gatt?.connected) {
                console.log(`Connecting to GATT Server on ${device.name} (${device.id}), attempt ${retry + 1}...`);
                await withTimeout(device.gatt?.connect(), 'Bluetooth connection');
                console.log('GATT connected');
            }
            if (device.gatt?.connected && !cancellationToken?.isCanceled) {
                console.log('Getting BlueRetro Service...');
                const serv = await withTimeout(device.gatt.getPrimaryService(brUuid[0]), 'Finding the BlueRetro service');
                console.log('Got BlueRetro Service');
                return serv;
            } else if(!cancellationToken?.isCanceled) {
                return await getGattService(device, retry + 1, cancellationToken);
            }
        } catch (error) {
            console.log('error connecting to gat service', error);
            lastError = `GATT: ${describe(error)}`;
            /* Drop a half-open attempt so the retry starts clean */
            try { device.gatt?.disconnect(); } catch { /* ignore */ }
            if(!cancellationToken?.isCanceled) {
                return await getGattService(device, retry + 1, cancellationToken);
            }
        }
    } else {
        return undefined;
    }

};

const getService = async (retry: number = 0, cancellationToken?: ICancellationToken): Promise<BluetoothRemoteGATTService> => {
    let dev: BluetoothDevice | undefined;
    if (retry == 0) lastError = '';
    if (retry < maxConnectRetries && !cancellationToken?.isCanceled) {
        try {
            dev = get(device);
            if (!dev) {
                console.log('Getting device');
                dev = await getDevice();
                console.log(`Picked ${dev.name} (${dev.id})`);
                device.set(dev);
            }

            if (!dev.gatt) {
                throw new Error('Unable to get GATT server');
            }

            let serv = get(service);
            if ((!serv || !dev.gatt.connected)) {
                console.log('Getting new connection to GATT service');
                serv = await getGattService(dev, 0, cancellationToken);
                if (!serv) {
                    throw new Error('Unable to connect to the GATT service');
                }
                console.log('Reading adapter configuration...');
                const config = await withTimeout(getDeviceConfiguration(serv), 'Reading the adapter configuration', 20000);
                console.log('Adapter configuration read', config);
                deviceConfig.set(config);
                service.set(serv);
                return serv;
            } else if(cancellationToken?.isCanceled) {
                throw new Error('Canceled');
            } 
            return serv;

        } catch (error) {
            if (!lastError || !dev) lastError = describe(error);
            if (dev && !cancellationToken?.isCanceled) {
                console.log('Error trying to establish connection to GATT service retrying...', error)
                return await getService(retry + 1, cancellationToken);
            }

        }
    }
    if(dev) {
        dev.gatt?.disconnect();
    }
    deviceConfig.set(undefined);
    device.set(undefined);
    service.set(undefined);
    if(!cancellationToken?.isCanceled) {
        throw new Error(lastError || 'Max connection retries exceeded');
    } else {
        throw new Error('Canceled');
    }
}

export { getService }