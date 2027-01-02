import { expect, test, type Page } from '@playwright/test';
import { savedState, saveState } from './demo-state';

const checkout = '/checkout/event-final-temporada?tt-final-general=1';
const costs = (page: Page) => page.locator('app-payment-result app-order-summary');
const buy = async (page: Page) => {
  await page.goto(checkout);
  await page.locator('app-checkout-actions button').click();
  const ref = page.getByRole('textbox', { name: 'Referencia de pago' });
  await ref.fill('DEMO-8A32CF09');
  return ref;
};
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const check = (page: Page) => page.getByRole('button', { name: 'Actualizar estado', exact: true });
const history = async (page: Page) => {
  await page.goto('/my-tickets?vista=compras');
  return page.locator('app-purchase-list a').filter({ hasText: 'Final de Temporada' });
};

test('review can be refreshed repeatedly and reopened after Back without a new purchase', async ({
  page,
}) => {
  await buy(page);
  await page.getByRole('button', { name: 'Enviar a revisión manual' }).click();
  await page.waitForURL('**/confirmation/*');
  await expect(heading(page)).toHaveText('Pago en revisión');
  const receipt = page.url(),
    orderId = receipt.split('/').at(-1)!;
  const status = page.locator('app-payment-result');
  await expect(status).toContainText('No vuelvas a pagar.');
  await expect(status).not.toContainText('DEMO-');
  await expect(status.locator('.select-all')).toHaveText(orderId);
  await expect(
    page.getByRole('link', { name: 'Informar un problema con la compra' }),
  ).toHaveAttribute('href', '/security/new?order=' + orderId);
  await expect(costs(page)).toContainText('21,60');
  const summary = costs(page).getByRole('button', { name: /Ver desglose/ });
  if (await summary.isVisible()) await summary.click();
  await expect(costs(page).getByText(/USD.1,60/)).toBeVisible();
  const update = check(page);
  await update.press('Enter');
  await expect(page.locator('app-confirmation main > [role=status]')).toContainText(
    'Pago en revisión. Estado actualizado',
  );
  await expect(update).toBeFocused();
  await update.dblclick();
  await expect(page.locator('app-confirmation main > [role=status]')).toContainText(
    'Pago en revisión. Estado actualizado',
  );
  await expect(costs(page).getByText(/USD.1,60/)).toBeVisible();
  await expect(page).toHaveURL(receipt);
  await expect(page.locator('app-checkout-actions, a[href^="/my-tickets/"]')).toHaveCount(0);
  await page.goBack();
  await expect(heading(page)).toHaveText('Pago en revisión');
  await expect(page.getByRole('main')).toContainText(orderId);
  // Use a browser reload. Firefox automation can create a new history entry after Back.
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => location.reload())]);
  await expect(heading(page)).toHaveText('Pago en revisión');
  await expect(page.locator('form')).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver mi compra', exact: true }).click();
  await expect(page).toHaveURL(receipt);
  await expect(heading(page)).toHaveText('Pago en revisión');
  const orders = await history(page);
  await expect(orders).toHaveCount(1);
  await expect(orders).toHaveAttribute('href', new URL(receipt).pathname);
  await expect(orders).toHaveAccessibleName(/En revisión.*Ver estado/);
  await expect(orders).not.toContainText(/Ver recibo|DEMO-8A32CF09/);
  await orders.click();
  await expect(heading(page)).toHaveText('Pago en revisión');
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toHaveCount(0);
});

test('a decline keeps the editable reference and the final amount, with just one ticket after retry', async ({
  page,
}) => {
  const ref = await buy(page);
  await page.getByRole('button', { name: 'Simular pago rechazado' }).click();
  const error = page.getByRole('alert').filter({ hasText: 'Pago rechazado' });
  await expect(error).toBeFocused();
  await expect(error).toBeInViewport();
  await expect(error).toContainText('Revisa la referencia');
  await expect(ref).toHaveValue('DEMO-8A32CF09');
  await expect(page.locator('input[name=buyer-email]')).toHaveValue('andrea.perez@example.com');
  await expect(page.getByRole('button', { name: /Simular pago aprobado.*21,60/ })).toBeEnabled();
  await ref.fill('DEMO-ABCDEF91');
  await expect(error).toHaveCount(0);
  await page.getByRole('button', { name: /Simular pago aprobado/ }).dblclick();
  await expect(heading(page)).toHaveText('Tu entrada está lista');
  await expect(page.locator('app-confirmation a[href^="/my-tickets/"]')).toHaveCount(1);
  const orders = await history(page);
  await expect(orders).toHaveCount(2);
  await expect(orders.filter({ hasText: 'Pagado' })).toHaveCount(1);
  await orders.filter({ hasText: 'Fallido' }).click();
  await expect(heading(page)).toHaveText('Pago rechazado');
  await expect(page.locator('app-confirmation a[href^="/my-tickets/"]')).toHaveCount(0);
  await expect(check(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Volver al evento' }).click();
  await expect(page).toHaveURL(/events\/final-de-temporada/);
});

test('switching to a method without reference clears a decline and gives relevant recovery instructions', async ({
  page,
}) => {
  await buy(page);
  const decline = page.getByRole('button', { name: 'Simular pago rechazado' });
  await decline.click();
  const alert = page.getByRole('alert').filter({ hasText: 'Pago rechazado' });
  await expect(alert).toBeVisible();
  await page.getByText('Tarjeta', { exact: true }).first().click();
  await expect(alert).toHaveCount(0);
  await decline.click();
  await expect(alert).toBeFocused();
  await expect(alert).not.toContainText('referencia');
  await expect(alert).toContainText('Cambia el método de pago');
});

test('a recorded pending payment keeps its reference, has no QR and cannot be cancelled as interrupted', async ({
  page,
  baseURL,
}) => {
  test.skip(
    !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(baseURL!).hostname),
    'Local demo fixture',
  );
  await buy(page);
  await page.getByRole('button', { name: 'Enviar a revisión manual' }).click();
  await page.waitForURL('**/confirmation/*');
  await expect(heading(page)).toHaveText('Pago en revisión');
  const original = page.url();
  const db = await savedState(page);
  const order = db.orders.find((o) => o.id === original.split('/').at(-1))!;
  order.status = 'pending';
  await saveState(page, db);
  await page.reload();
  await expect(heading(page)).toHaveText('Pago pendiente');
  await check(page).click();
  await expect(page.locator('app-confirmation main > [role=status]')).toContainText(
    'Estado actualizado',
  );
  await expect(page.getByRole('button', { name: 'Cancelar intento sin pago' })).toHaveCount(0);
  await expect(page.locator('app-confirmation a[href^="/my-tickets/"]')).toHaveCount(0);
  await expect(page).toHaveURL(original);
  const row = await history(page);
  await expect(row).toHaveAccessibleName(/Pendiente.*Ver estado/);
  await expect(row).not.toContainText(/Ver recibo|DEMO-8A32CF09/);
  await buy(page);
  await page.getByRole('button', { name: /Simular pago aprobado/ }).click();
  await expect(page.getByRole('alert')).toContainText('referencia ya está registrada');
  const saved = await savedState(page);
  expect(saved.orders).toEqual(db.orders);
  expect(saved.tickets).toEqual(db.tickets);
});
test('the decline and its reference remain readable above the payment bar at 320px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const ref = await buy(page);
  await page.getByRole('button', { name: 'Simular pago rechazado' }).click();
  const warning = page.getByRole('alert').filter({ hasText: 'Pago rechazado' });
  await expect(warning).toBeFocused();
  await expect(warning).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () =>
      ref.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <=
          document.querySelector('.payment-bar')!.getBoundingClientRect().top,
      ),
    )
    .toBe(true);
  await expect(ref).toHaveValue('DEMO-8A32CF09');
});
