import type { MockDatabaseState } from '../models';

export const snapshotKey = 'bolexa.mock-db.v1';
let store: Promise<ReturnType<typeof import('./device-store').createDeviceStore>> | undefined;
export function deviceStore() {
  return (store ??= import('./device-store').then((m) => m.createDeviceStore()));
}

export const initialDemo: { state: MockDatabaseState | null; available: boolean; locked: boolean } =
  { state: null, available: true, locked: false };

export async function releaseDevice(clear: boolean) {
  const old = store;
  store = undefined;
  if (clear && old) await (await old).forget();
}

// Only returning visitors need to wait for the device store before bootstrap.
export async function restoreDemo() {
  let encrypted = false;
  try {
    const raw = localStorage.getItem(snapshotKey);
    if (!raw) return;
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      localStorage.removeItem(snapshotKey);
      return;
    }
    if (data?.v === 2) {
      encrypted = true;
      initialDemo.state = await (await deviceStore()).restore(raw);
      if (!initialDemo.state && localStorage.getItem(snapshotKey) === raw) {
        localStorage.removeItem(snapshotKey);
        await releaseDevice(true);
      }
      return;
    }
    // Remove the plaintext copy even when storage is blocked or the migration fails.
    localStorage.removeItem(snapshotKey);
    if (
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
      initialDemo.state = data;
      const protectedData = await (await deviceStore()).seal(data);
      if (!localStorage.getItem(snapshotKey)) localStorage.setItem(snapshotKey, protectedData);
    }
  } catch {
    // Preserve an existing encrypted snapshot if key access is temporarily unavailable.
    initialDemo.available = false;
    initialDemo.locked = encrypted;
  }
}
