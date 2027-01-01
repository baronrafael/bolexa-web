import { chooseAccount, openDemo } from '../scripts/demo-account.mjs';
import { test, expect, type Page } from '@playwright/test';
import { createInitialMockDatabase } from '../src/app/data-access/mock/mock-data';
import { snapshotKey } from '../src/app/data-access/mock/demo-storage';
import { savedState } from './demo-state';

const example = 'privacidad@example.com';
const raw = (page: Page) => page.evaluate((key) => localStorage.getItem(key), snapshotKey);
const email = (page: Page) => page.locator('[name="buyer-email"]');
async function save(page: Page) {
  await page.goto('/profile/edit');
  await email(page).fill(example);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
}
async function legacy(page: Page) {
  const seed = createInitialMockDatabase();
  seed.users[0].email = example;
  await page.goto('/');
  await page.evaluate(({ key, seed }) => localStorage.setItem(key, JSON.stringify(seed)), {
    key: snapshotKey,
    seed,
  });
  await page.goto('/profile/edit');
  await expect(email(page)).toHaveValue(example);
}

test('legacy accounts migrate once, the QR stays private and reset clears other tabs', async ({
  page,
  context,
}) => {
  await legacy(page);
  const first = await raw(page);
  expect(Object.keys(JSON.parse(first!)).sort()).toEqual(['data', 'iv', 'v']);
  expect(first).not.toMatch(/example\.com|BLX-|PM-483920|Andrea|ticket-1001/);
  const second = await context.newPage();
  await second.goto('/profile');
  await expect(second.getByText(example)).toBeVisible();
  await page.locator('[name="buyer-name"]').fill('Perfil de prueba');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText(/Cambios guardados/)).toBeVisible();
  expect(JSON.parse((await raw(page))!).iv).not.toBe(JSON.parse(first!).iv);
  await expect(
    second.getByRole('main').getByText('Perfil de prueba', { exact: true }),
  ).toBeVisible();
  await openDemo(page);
  await page.getByRole('button', { name: 'Reiniciar demo' }).click();
  await page.getByRole('button', { name: 'Confirmar reinicio' }).click();
  await expect.poll(() => raw(page)).toBeNull();
  await expect(second.getByText(example)).toHaveCount(0);
  await second.reload();
  await expect(second.getByText('andrea.perez@example.com')).toBeVisible();
});

test('saved demo data expires after thirty inactive days on the next visit', async ({ page }) => {
  await save(page);
  await expect(page.getByText(/Cambios guardados/)).toBeVisible();
  expect((await savedState(page)).users[0].email).toBe(example);
  await page.clock.setFixedTime(Date.now() + 31 * 86400000);
  await page.goto('/profile/edit');
  await expect(email(page)).toHaveValue('andrea.perez@example.com');
  expect(await raw(page)).toBeNull();
});

test('blocked device storage keeps the current tab usable and removes plaintext', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await legacy(page);
  expect(await raw(page)).toBeNull();
  await page.locator('[name="buyer-name"]').fill('Prueba temporal');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText(/solo se aplicaron a esta sesión/)).toBeVisible();
  expect(await raw(page)).toBeNull();
  await page.reload();
  await expect(page.getByText(example)).toHaveCount(0);
});

test('a temporarily unavailable key keeps the sealed snapshot and hides seed passes', async ({
  page,
  context,
}) => {
  await save(page);
  await expect(page.getByText(/Cambios guardados/)).toBeVisible();
  const before = await raw(page);
  const limited = await context.newPage();
  await limited.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', { value: undefined }),
  );
  await limited.goto('/my-tickets/ticket-1001');
  await expect(limited.getByText(/No se pudieron abrir los datos guardados/)).toBeVisible();
  await expect(limited.locator('app-empty-state')).toBeVisible();
  await expect(limited.getByAltText('Código QR de tu entrada')).toHaveCount(0);
  expect(await raw(limited)).toBe(before);
  await page.reload();
  await expect(page.getByText(example)).toBeVisible();
});

for (const invalid of ['{"v":2,', '{"v":3,"data":"future"}']) {
  test(
    'an unreadable ' +
      (invalid.endsWith(',') ? 'partial' : 'newer') +
      ' snapshot never restores demo QR codes',
    async ({ page }) => {
      await page.goto('/');
      await page.evaluate(({ key, invalid }) => localStorage.setItem(key, invalid), {
        key: snapshotKey,
        invalid,
      });
      await page.goto('/my-tickets/ticket-1001');
      await expect(
        page.locator('app-empty-state').or(page.getByAltText('Código QR de tu entrada')),
      ).toBeVisible();
      await expect(page.getByAltText('Código QR de tu entrada')).toHaveCount(0);
      await expect(page.getByText(/No se pudieron abrir los datos guardados/)).toBeVisible();
      expect(await raw(page)).toBe(invalid);
      await openDemo(page);
      await page.getByRole('button', { name: 'Reiniciar demo' }).click();
      await page.getByRole('button', { name: 'Confirmar reinicio' }).click();
      await expect.poll(() => raw(page)).toBeNull();
      await chooseAccount(page, /Andrea/);
      await page.goto('/my-tickets/ticket-1001');
      await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
    },
  );
}
