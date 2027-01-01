import { expect, test, type Page } from '@playwright/test';
import { holdPayments, savedState as database, saveState } from './demo-state';

const seats = '/checkout/event-noches-stand-up?tt-standup-platea=B1';
const general = '/checkout/event-caracas-music-fest?tt-cmf-general=1';
const approve = (page: Page) => page.getByRole('button', { name: /Simular pago aprobado/ });
const reference = (page: Page) => page.getByRole('button', { name: /Usar referencia/ }).click();

test('expired hold requires renewal, decline preserves the seat for a successful retry', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(seats);
  await reference(page);
  await expect(page.getByRole('timer')).toBeVisible();
  await page.clock.fastForward(601000);
  await expect(page.getByText('Reserva vencida')).toBeVisible();
  await expect(approve(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Volver a reservar' }).click();
  await expect(approve(page)).toBeEnabled();
  const before = await database(page);
  await page.getByRole('button', { name: 'Simular pago rechazado' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Pago rechazado' });
  await expect(alert).toBeFocused();
  await expect(alert).toBeInViewport();
  const failed = await database(page);
  expect(failed.tickets).toEqual(before.tickets);
  expect(failed.seatHolds).toEqual(before.seatHolds);
  expect(failed.orders.at(-1)?.status).toBe('failed');
  await approve(page).click();
  await expect(page.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(1);
  const paid = await database(page);
  expect(paid.tickets).toHaveLength(before.tickets.length + 1);
  expect(paid.tickets.at(-1)?.seat).toBe('B1');
  expect(paid.seatHolds).toHaveLength(0);
});

test('two tabs compete for the last ticket and the loser can return to the event', async ({
  page,
  context,
}) => {
  // Opening a seated checkout persists the demo fixture in this isolated browser context.
  await page.goto(seats);
  await expect(page.getByRole('timer')).toBeVisible();
  const seed = await database(page);
  // This race needs independent buyers. A shared queue pass would stop the second order first.
  seed.events.find((e) => e.id === 'event-caracas-music-fest')!.requiresQueue = false;
  const type = seed.ticketTypes.find((t) => t.id === 'tt-cmf-general')!;
  type.quantityTotal = type.quantitySold + 1;
  await saveState(page, seed);
  const pages = [page, await context.newPage()];
  await Promise.all(
    pages.map(async (tab) => {
      await tab.goto(general);
      await reference(tab);
    }),
  );
  await Promise.all(pages.map((tab) => approve(tab).click()));
  const soldOut = (tab: Page) => tab.getByText(/No quedan suficientes entradas/);
  await Promise.all(
    pages.map((tab) =>
      expect(tab.getByRole('link', { name: /Ver entrada QR/ }).or(soldOut(tab))).toBeVisible(),
    ),
  );
  const confirmations = await Promise.all(
    pages.map((tab) => tab.getByRole('link', { name: /Ver entrada QR/ }).count()),
  );
  expect(confirmations.sort()).toEqual([0, 1]);
  const after = await database(page);
  expect(after.tickets).toHaveLength(seed.tickets.length + 1);
  expect(after.ticketTypes.find((t) => t.id === type.id)?.quantitySold).toBe(type.quantityTotal);
  const loser = (await soldOut(page).isVisible()) ? page : pages[1];
  await expect(soldOut(loser)).toBeFocused();
  await expect(loser.locator('app-ticket-options')).toBeVisible();
  await expect(
    loser.locator('app-ticket-type-selector').filter({ hasText: 'General' }),
  ).toContainText('Agotadas');
  await expect(
    loser.locator('app-ticket-type-selector').filter({ hasText: 'General' }).getByRole('button'),
  ).toHaveCount(0);
  await expect(loser.locator('app-checkout-actions button')).toBeDisabled();
  loser.once('dialog', (dialog) => dialog.accept());
  await loser.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(loser.getByRole('heading', { level: 1, name: /Caracas Music Fest/ })).toBeVisible();
  await expect(loser.getByRole('button', { name: /General.*Agotadas/ })).toBeDisabled();
});

test('a stale cart can recover the last remaining ticket without paying the old quantity', async ({
  page,
  context,
}) => {
  const { before, type, ref } = await preparePartialSale(page, await context.newPage());
  await approve(page).click();
  await expect(page.getByText(/No quedan suficientes entradas/)).toBeFocused();
  await expect(page.locator('app-ticket-options')).toBeVisible();
  await expect(page.locator('app-ticket-type-selector')).toContainText('Última entrada');
  await expect(page.getByRole('button', { name: 'Agregar entrada General' })).toBeDisabled();
  await expect(page.locator('app-ticket-options output')).toHaveText('1');
  await expect(ref).toHaveValue('PM-302952');
  await expect(page).toHaveURL(/tt-final-general=1/);
  await page.getByRole('button', { name: /Listo.*21,60/ }).click();
  await expect(approve(page)).toHaveAccessibleName(/21,60/);
  await approve(page).click();
  await expect(page.getByRole('heading', { name: 'Tu entrada está lista' })).toBeVisible();
  const after = await database(page);
  expect(after.orders.filter((o) => o.eventId === type.eventId).map((o) => o.total)).toEqual([
    21.6, 21.6,
  ]);
  expect(after.tickets).toHaveLength(before.tickets.length + 2);
  expect(after.ticketTypes.find((t) => t.id === type.id)?.quantitySold).toBe(type.quantityTotal);
});

test('a seat that expires while payment is queued can only be sold to its new holder', async ({
  page,
  context,
}) => {
  await page.clock.install();
  await page.goto(seats);
  await reference(page);
  await expect(page.getByRole('timer')).toBeVisible();
  const before = await database(page);
  const gate = await holdPayments(page);
  try {
    await approve(page).click();
    await expect.poll(gate.pending).toBe(1);
    await page.clock.fastForward(601000);
    await expect(page.getByText('Reserva vencida', { exact: true })).toBeVisible();
  } finally {
    await gate.release();
  }
  await expect(page.getByText(/La reserva venció o cambió/)).toBeVisible();
  await expect(approve(page)).toBeDisabled();
  const interrupted = await database(page);
  expect(interrupted.orders).toEqual(before.orders);
  expect(interrupted.tickets).toEqual(before.tickets);

  const fresh = await context.newPage();
  await fresh.goto(seats);
  await reference(fresh);
  await expect(fresh.getByRole('timer')).toBeVisible();
  await approve(fresh).click();
  await expect(fresh.getByRole('link', { name: /Ver entrada QR/ })).toBeVisible();
  await page.getByRole('button', { name: 'Volver a reservar' }).click();
  await expect(page.getByText(/Una butaca ya no está disponible/)).toBeVisible();
  await expect(approve(page)).toBeDisabled();
  const after = await database(fresh);
  expect(after.tickets).toHaveLength(before.tickets.length + 1);
  expect(after.tickets.at(-1)?.seat).toBe('B1');
  expect(after.orders).toHaveLength(before.orders.length + 1);
  expect(after.seatHolds).toHaveLength(0);
});

async function preparePartialSale(page: Page, other: Page) {
  await page.goto(seats);
  await expect(page.getByRole('timer')).toBeVisible();
  const before = await database(page);
  const type = before.ticketTypes.find((t) => t.id === 'tt-final-general')!;
  type.quantityTotal = type.quantitySold + 2;
  await saveState(page, before);
  const path = '/checkout/event-final-temporada?tt-final-general=';
  await page.goto(path + 2);
  const ref = page.getByRole('textbox', { name: 'Referencia de pago' });
  await ref.fill('PM-302952');
  await other.goto(path + 1);
  await reference(other);
  await approve(other).click();
  await expect(other.getByRole('link', { name: /Ver entrada QR/ })).toBeVisible();
  return { before, type, ref };
}

test('a late inventory error must not replace the address of a different page', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await preparePartialSale(page, other);
  const gate = await holdPayments(other);
  try {
    await approve(page).click();
    await expect.poll(gate.pending).toBe(1);
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('.shell-header .brand-link').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('app-checkout-page')).toHaveCount(0);
  } finally {
    await gate.release();
  }
  await other.evaluate(() => navigator.locks.request('bolexa-demo-inventory', () => undefined));
  await page.reload();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('app-checkout-page')).toHaveCount(0);
});
