import { test, expect, type Page } from '@playwright/test';
import { savedState as readState, readState as current, saveState } from './demo-state';

const event = '/events/caracas-music-fest';
const checkout = '/checkout/event-caracas-music-fest?tt-cmf-general=2';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const phase = (page: Page, name: string) =>
  expect(page.locator('.gate')).toHaveAttribute('data-phase', name);

async function join(page: Page) {
  await button(page, 'Unirme a la fila').click();
  await phase(page, 'lobby');
}

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

test('one place across checkout, reload and a second tab, including a lost connection', async ({
  page,
  context,
}) => {
  await page.goto(checkout);
  await phase(page, 'welcome');
  expect(await current(page)).toBeNull();
  await expect(page.locator('app-checkout-page')).toHaveCount(0);
  await expect(button(page, 'Unirme a la fila')).toBeInViewport({ ratio: 1 });
  await join(page);
  const initial = await readState(page);
  await page.clock.fastForward(12000);
  await phase(page, 'line');
  await expect(page.getByRole('progressbar')).toHaveAttribute('max', '12');
  const second = await context.newPage();
  await second.goto(event + '/');
  await phase(second, 'line');
  await page.reload();
  await phase(page, 'line');
  expect((await readState(page)).queueEntries).toEqual(initial.queueEntries);
  await context.setOffline(true);
  await expect(page.getByRole('alert')).toContainText('Sin conexión');
  await page.clock.fastForward(25000);
  await expect(button(page, 'Entrar a la venta')).toHaveCount(0);
  await context.setOffline(false);
  await phase(page, 'ready');
  await phase(second, 'ready');
  await button(second, 'Entrar a la venta').click();
  await expect(second.locator('app-ticket-options')).toBeVisible();
  await expect(page.locator('app-order-summary')).toContainText('2 × General');
  const active = await readState(page);
  expect(active.queueEntries).toHaveLength(0);
  expect(active.queuePasses).toHaveLength(1);
  await page.reload();
  await expect(page.locator('app-checkout-actions')).toBeVisible();
  expect((await readState(page)).queuePasses).toEqual(active.queuePasses);
  await context.setOffline(true);
  await expect(page.getByRole('alert')).toContainText('Sin conexión');
  await expect(page.locator('.admitted')).toHaveAttribute('inert', '');
  await page.clock.fastForward(601000);
  await context.setOffline(false);
  await phase(page, 'expired');
  await phase(second, 'expired');
  await expect(page.locator('app-checkout-actions')).toHaveCount(0);
  expect((await readState(page)).orders).toEqual(initial.orders);
});

test('leaving requires confirmation and a missed invitation cannot start checkout', async ({
  page,
}) => {
  await page.goto(event);
  await join(page);
  await button(page, 'Salir de la fila').click();
  await button(page, 'Quedarme').click();
  await phase(page, 'lobby');
  await button(page, 'Salir de la fila').click();
  await button(page, 'Confirmar salida').click();
  await phase(page, 'welcome');
  await join(page);
  await page.clock.fastForward(35000);
  await phase(page, 'ready');
  await page.clock.fastForward(121000);
  await phase(page, 'expired');
  await page.goto(checkout);
  await phase(page, 'expired');
  await button(page, 'Volver a la fila').click();
  await phase(page, 'lobby');
  expect((await readState(page)).queueEntries).toHaveLength(1);
  await page.goto('/events/final-de-temporada');
  await expect(page.locator('app-ticket-options')).toBeVisible();
  await expect(page.locator('app-sale-queue')).toHaveCount(0);
});

test('a decline retains the original deadline and a paid order consumes the turn in all tabs', async ({
  page,
  context,
}) => {
  await page.goto(checkout);
  await join(page);
  await page.clock.fastForward(35000);
  await button(page, 'Entrar a la venta').click();
  await button(page, 'Usar referencia de prueba').click();
  const initial = await readState(page);
  const second = await context.newPage();
  await second.goto(checkout);
  await expect(second.locator('app-checkout-actions')).toBeVisible();
  await button(page, 'Simular pago rechazado').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Pago rechazado' })).toBeFocused();
  expect((await readState(page)).queuePasses?.[0].expires).toEqual(
    initial.queuePasses?.[0].expires,
  );
  await page.getByRole('button', { name: /Simular pago aprobado/ }).click();
  await expect(page.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(2);
  await phase(second, 'used');
  await expect(second.locator('app-checkout-actions')).toHaveCount(0);
  await second.getByRole('link', { name: 'Ver mi compra' }).click();
  await expect(second).toHaveURL(page.url());
  expect((await readState(second)).tickets).toHaveLength(initial.tickets.length + 2);
});

test('a suspension and sellout update the open room without issuing a pass', async ({
  page,
  context,
}) => {
  await page.goto(event);
  await join(page);
  const other = await context.newPage();
  await other.goto('/');
  for (const status of ['paused', 'sold_out'] as const) {
    const db = await readState(other);
    for (const type of db.ticketTypes.filter((t) => t.eventId === 'event-caracas-music-fest'))
      type.status = status;
    await saveState(other, db);
    await phase(page, status === 'paused' ? 'paused' : 'sold');
  }
  await page.clock.fastForward(35000);
  await expect(button(page, 'Entrar a la venta')).toHaveCount(0);
  expect((await readState(page)).queuePasses ?? []).toHaveLength(0);
});

test('an overnight tab must obtain a new turn without replaying old payment data', async ({
  page,
  context,
}) => {
  await page.goto(checkout);
  await join(page);
  await page.clock.fastForward(35000);
  await button(page, 'Entrar a la venta').click();
  const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
  await reference.fill('PM-301485');
  const before = await readState(page);
  await context.setOffline(true);
  try {
    await expect(page.getByRole('alert')).toContainText('Sin conexión');
    await page.clock.fastForward(8 * 60 * 60 * 1000);
  } finally {
    await context.setOffline(false);
  }
  await phase(page, 'expired');
  await expect(page.locator('app-checkout-actions')).toHaveCount(0);
  await page.reload();
  await phase(page, 'expired');
  await button(page, 'Volver a la fila').click();
  await phase(page, 'lobby');
  await page.clock.fastForward(35000);
  await button(page, 'Entrar a la venta').click();
  await expect(reference).toBeEmpty();
  const after = await readState(page);
  expect(after.queuePasses).toHaveLength(1);
  expect(after.queuePasses![0].id).not.toBe(before.queuePasses![0].id);
  expect(after.orders).toEqual(before.orders);
  expect(after.tickets).toEqual(before.tickets);
});
