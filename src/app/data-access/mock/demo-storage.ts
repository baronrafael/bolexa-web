import type { MockDatabaseState } from '../models';

export const snapshotKey = 'bolexa.mock-db.v1';
let store: Promise<ReturnType<typeof import('./device-store').createDeviceStore>> | undefined;
export function deviceStore() {
  return (store ??= import('./device-store').then((m) => m.createDeviceStore()));
}

export const initialDemo: { state: MockDatabaseState | null; available: boolean; locked: boolean } =
  { state: null, available: true, locked: false };

export async function releaseDevice(clear: boolean) {
  const old = store ?? (clear && typeof indexedDB !== 'undefined' ? deviceStore() : undefined);
  store = undefined;
  if (clear && old) await (await old).forget();
}

// Only returning visitors need to wait for the device store before bootstrap.
export async function restoreDemo() {
  let existing = false;
  try {
    const raw = localStorage.getItem(snapshotKey);
    if (raw === null) return;
    existing = true;
    const data = JSON.parse(raw);
    if (data?.v === 2) {
      initialDemo.state = await (await deviceStore()).restore(raw);
      if (!initialDemo.state && localStorage.getItem(snapshotKey) === raw) {
        localStorage.removeItem(snapshotKey);
        await releaseDevice(true);
      }
      return;
    }
    if (
      data?.v === undefined &&
      [
        'users',
        'orders',
        'events',
        'tickets',
        'ticketTypes',
        'venues',
        'organizers',
        'orderItems',
        'checkIns',
        'promoCodes',
      ].every((k) => Array.isArray(data?.[k])) &&
      data.users.some((u: { role?: string }) => u?.role === 'consumer') &&
      data.users.every((u: { email?: string }) => typeof u?.email === 'string')
    ) {
      // Only remove a recognized legacy copy, even if its migration later fails.
      localStorage.removeItem(snapshotKey);
      existing = false;
      initialDemo.state = data;
      const device = await deviceStore();
      const protectedData = await device.seal(data);
      if (!localStorage.getItem(snapshotKey)) await device.publish(snapshotKey, protectedData);
    } else throw new Error('Unknown demo data');
  } catch {
    // A truncated or newer snapshot may contain revoked tickets. Leave it
    // untouched until the user can recover it or explicitly resets the demo.
    initialDemo.available = false;
    initialDemo.locked = existing;
  }
}
