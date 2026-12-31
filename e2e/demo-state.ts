import { expect, type Page } from '@playwright/test';
import { createDeviceStore } from '../src/app/data-access/mock/device-store';
import { snapshotKey } from '../src/app/data-access/mock/demo-storage';
import type { MockDatabaseState } from '../src/app/data-access/models';

// Read and seed only the synthetic data in Playwright's isolated local context.
async function fixtureStore(page: Page) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(page.url()).hostname))
    throw new Error('Local test fixtures only');
  return page.evaluateHandle(createDeviceStore);
}
export async function readState(page: Page) {
  const store = await fixtureStore(page);
  try {
    return await store.evaluate(async (s, key) => {
      const raw = localStorage.getItem(key);
      return raw ? await s.restore(raw) : null;
    }, snapshotKey);
  } finally {
    await store.dispose();
  }
}
export async function waitForSnapshot(page: Page) {
  await expect
    .poll(() => page.evaluate((key) => !!localStorage.getItem(key), snapshotKey))
    .toBe(true);
}
export async function savedState(page: Page) {
  await waitForSnapshot(page);
  const state = await readState(page);
  if (!state) throw Error('Expected a durable demo snapshot');
  return state;
}
export async function saveState(page: Page, state: MockDatabaseState) {
  const store = await fixtureStore(page);
  try {
    await store.evaluate(async (s, { key, state }) => s.publish(key, await s.seal(state)), {
      key: snapshotKey,
      state,
    });
  } finally {
    await store.dispose();
  }
}

// Stop only this browser's simulated inventory while the test queues real UI actions.
export async function holdPayments(controller: Page) {
  const release = await controller.evaluateHandle(
    () =>
      new Promise<() => void>((resolve) => {
        void navigator.locks.request('bolexa-demo-inventory', () => new Promise<void>(resolve));
      }),
  );
  const pending = () =>
    controller.evaluate(
      async () =>
        (await navigator.locks.query()).pending?.filter(
          (lock) => lock.name === 'bolexa-demo-inventory',
        ).length,
    );
  return {
    pending,
    release: async () => {
      await release.evaluate((unlock) => unlock());
      await release.dispose();
    },
  };
}
