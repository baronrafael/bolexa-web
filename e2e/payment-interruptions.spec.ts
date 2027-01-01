import { chooseAccount, openDemo } from '../scripts/demo-account.mjs';
import { expect, test, type Page } from '@playwright/test';
import { holdPayments, readState, savedState, waitForSnapshot } from './demo-state';

const checkout = '/checkout/event-final-temporada?tt-final-general=2';
const approve = (page: Page) => page.getByRole('button', { name: /Simular pago aprobado/ });
const receipt = (page: Page) => page.getByRole('heading', { name: 'Tus entradas están listas' });
const prepare = async (page: Page) => {
  await page.goto(checkout);
  await page.getByRole('textbox', { name: 'Referencia de pago' }).fill('PM-490112');
  await expect(approve(page)).toBeEnabled();
};

async function expectSinglePayment(page: Page) {
  await expect(receipt(page)).toBeVisible();
  const tickets = page.getByRole('link', { name: /Ver entrada QR/ });
  await expect(tickets).toHaveCount(2);
  const state = await savedState(page);
  const orders = state.orders.filter((order) => order.eventId === 'event-final-temporada');
  expect(orders.map((order) => order.status)).toEqual(['paid']);
  const issued = state.tickets.filter((ticket) => ticket.orderId === orders[0].id);
  expect(issued).toHaveLength(2);
  expect(new Set(issued.map((ticket) => ticket.qrCode)).size).toBe(2);
  return orders[0].id;
}

test('a burst of clicks and repeated form submissions commits just one payment', async ({
  page,
}) => {
  await prepare(page);
  const gate = await holdPayments(page);
  try {
    await approve(page).evaluate((node: HTMLButtonElement) => {
      const form = node.closest('form')!;
      for (let tap = 0; tap < 12; tap++) {
        node.click();
        form.requestSubmit();
      }
    });
    await expect.poll(gate.pending).toBe(1);
    await expect(page.locator('form.checkout-layout')).toHaveAttribute('aria-busy', 'true');
    await expect(receipt(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Enviar a revisión manual' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Simular pago rechazado' })).toBeDisabled();
    await page.keyboard.press('Enter');
    expect(await gate.pending()).toBe(1);
  } finally {
    await gate.release();
  }
  const id = await expectSinglePayment(page);
  await page.reload();
  expect(await expectSinglePayment(page)).toBe(id);
});

test('closing a waiting tab cancels its pending request and allows one clean retry', async ({
  page,
  context,
}) => {
  await page.goto('/profile');
  const interrupted = await context.newPage();
  await prepare(interrupted);
  const gate = await holdPayments(page);
  try {
    await approve(interrupted).click();
    await expect.poll(gate.pending).toBe(1);
    await interrupted.close();
    await expect.poll(gate.pending).toBe(0);
  } finally {
    await gate.release();
  }
  expect(
    (await readState(page))?.orders.filter((o) => o.eventId === 'event-final-temporada') ?? [],
  ).toEqual([]);
  await prepare(page);
  await approve(page).click();
  await expectSinglePayment(page);
});

async function resetDemo(page: Page) {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await openDemo(page);
  await button('Reiniciar demo').click();
  await button('Confirmar reinicio').click();
  await expect(page.getByText(/Demo reiniciada/)).toBeVisible();
}

const restart = (page: Page) => page.getByRole('button', { name: 'Recargar página' });

test('reset in another tab invalidates a prepared checkout even before the first purchase', async ({
  page,
  context,
}) => {
  await prepare(page);
  const reset = await context.newPage();
  await reset.goto('/profile');
  expect(await readState(reset)).toBeNull();
  await resetDemo(reset);
  await expect(restart(page)).toBeVisible();
  await expect(approve(page)).toHaveCount(0);
  await restart(page).click();
  const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
  await expect(reference).toBeEmpty();
  await reference.fill('PM-291409');
  await approve(page).click();
  const id = await expectSinglePayment(page);
  await page.reload();
  expect(await expectSinglePayment(page)).toBe(id);
});

test('a reset cancels a payment that is already waiting for inventory', async ({
  page,
  context,
}) => {
  await page.goto('/profile/edit');
  await page.locator('[name=buyer-name]').fill('Antes del reinicio');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText(/Cambios guardados/)).toBeVisible();
  const buyer = await context.newPage();
  await prepare(buyer);
  const gate = await holdPayments(page);
  try {
    await approve(buyer).click();
    await expect.poll(gate.pending).toBe(1);
    await resetDemo(page);
    await expect(restart(buyer)).toBeVisible();
  } finally {
    await gate.release();
  }
  // Another request for this lock only runs after the stale write has finished.
  await page.evaluate(() => navigator.locks.request('bolexa-demo-inventory', () => undefined));
  expect(await readState(page)).toBeNull();
  await expect(receipt(buyer)).toHaveCount(0);
  await restart(buyer).click();
  await expect(buyer.locator('[name=buyer-name]')).toHaveValue('Andrea Perez');
  await expect(buyer.getByRole('textbox', { name: 'Referencia de pago' })).toBeEmpty();
});

test('a suspended checkout notices the reset on submit without a storage event', async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true),
  );
  await prepare(page);
  const other = await context.newPage();
  await other.goto('/profile');
  await resetDemo(other);
  await approve(page).click();
  await expect(restart(page)).toBeVisible();
  await expect(receipt(page)).toHaveCount(0);
  expect(await readState(other)).toBeNull();
});

test('a reset closes an expanded QR and the old ticket cannot replace a new purchase', async ({
  page,
  context,
}) => {
  await prepare(page);
  await approve(page).click();
  const original = await expectSinglePayment(page);
  await page
    .getByRole('link', { name: /Ver entrada QR/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Ampliar QR' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/profile');
  await resetDemo(other);
  await expect(restart(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const qr = page.getByAltText(/Código QR/);
  await expect(qr).toHaveCount(0);

  await chooseAccount(other, /Andrea/);
  await prepare(other);
  await approve(other).click();
  const fresh = await expectSinglePayment(other);
  expect(fresh).not.toBe(original);
  await restart(page).click();
  await expect(page.getByText('Entrada no encontrada', { exact: true })).toBeVisible();
  await expect(qr).toHaveCount(0);
  await other.reload();
  expect(await expectSinglePayment(other)).toBe(fresh);
});

test('closing offline after the first save keeps one recoverable order even without a receipt', async ({
  page,
  context,
}) => {
  await page.goto('/profile');
  const buyer = await context.newPage();
  // With data saver the receipt cannot already be preloaded when the network drops.
  await buyer.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
  });
  await prepare(buyer);
  const gate = await holdPayments(page);
  try {
    // Let the payment module load, then lose the network before the receipt can download.
    try {
      await approve(buyer).click();
      await expect.poll(gate.pending).toBe(1);
      await context.setOffline(true);
    } finally {
      await gate.release();
    }
    await waitForSnapshot(page);
    await expect(buyer.getByRole('dialog')).toContainText('abrir el recibo');
    await expect(receipt(buyer)).toHaveCount(0);
    await buyer.close({ runBeforeUnload: false });
  } finally {
    await context.setOffline(false);
  }

  const fresh = await context.newPage();
  await fresh.goto('/my-tickets?vista=compras');
  const purchase = fresh.locator('app-purchase-list a').filter({ hasText: 'Final de Temporada' });
  await expect(purchase).toHaveCount(1);
  await purchase.click();
  const id = await expectSinglePayment(fresh);
  await prepare(page);
  await approve(page).click();
  await expect(page.getByRole('alert')).toContainText('referencia ya está registrada');
  await fresh.reload();
  expect(await expectSinglePayment(fresh)).toBe(id);
});
