import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
});

test('inspecting the plan never adds tickets and only the controls change the order', async ({
  page,
  hasTouch,
}) => {
  await page.goto('/events/caracas-music-fest?city=Caracas');
  await enterSale(page);
  const map = page.getByRole('region', { name: 'Elige tu zona' });
  const vip = map.getByRole('button', { name: /VIP, ver detalles/ });
  const general = map.getByRole('button', { name: /General, ver detalles/ });
  const rows = page.locator('app-zone-rows output');
  const next = page.getByRole('link', { name: 'Continuar', exact: true });
  await expect(next).toBeDisabled();
  if (hasTouch) await vip.tap();
  else await vip.press('Enter');
  await expect(vip).toHaveAttribute('aria-expanded', 'true');
  await expect(rows).toHaveText(['0', '0']);
  await expect(page).not.toHaveURL(/tt-cmf-/);
  await page.getByRole('button', { name: 'Agregar entrada VIP' }).click();
  await general.click();
  await expect(rows).toHaveText(['1', '0']);
  await page.getByRole('button', { name: 'Agregar entrada General' }).click();
  await expect(rows).toHaveText(['1', '1']);
  await page.getByRole('button', { name: 'Quitar entrada VIP' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Agregar entrada VIP' })).toBeFocused();
  await expect(rows).toHaveText(['0', '1']);
  await expect(page).toHaveURL(/tt-cmf-general=1/);
  await expect(page).not.toHaveURL(/tt-cmf-vip/);
  await next.click();
  const checkout = page.locator('app-checkout-page');
  await expect(checkout.locator('app-checkout-actions')).toBeVisible();
  await expect(checkout.locator('app-ticket-options')).toHaveCount(0);
  const summary = checkout.locator('app-order-summary');
  await expect(summary).toBeVisible();
  await expect(summary).toContainText('1 × General');
  await expect(summary).toContainText('37,80');
  await expect(summary).not.toContainText('VIP');
  if (hasTouch) {
    const box = await summary.boundingBox();
    const contact = await page.locator('app-buyer-contact-fields').boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(contact!.y);
  }
});

test('removing the last ticket survives a reload and the buyer can recover', async ({ page }) => {
  await page.goto('/checkout/event-caracas-music-fest?city=Caracas&tt-cmf-general=1');
  await enterSale(page);
  const edit = page.locator('.booking summary');
  await edit.press('Enter');
  await page.getByRole('button', { name: 'Quitar entrada General' }).click();
  const pay = page.locator('app-checkout-actions button');
  await expect(pay).toBeDisabled();
  await page.reload();
  await expect(page.locator('app-ticket-options output')).toHaveText(['0', '0']);
  await expect(pay).toBeDisabled();
  await expect(page.getByText(/La disponibilidad cambió/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Agregar entrada VIP' }).click();
  await page.getByRole('button', { name: /Listo.*81,00/ }).click();
  await expect(edit).toBeFocused();
  await expect(edit).toContainText('1 × VIP');
  await expect(edit.getByText('Editar selección')).toBeVisible();
  await expect(pay).toBeEnabled();
  await expect(pay).toContainText('Continuar al pago');
  await expect(page).not.toHaveURL(/selection=empty/);
  await page.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(page.locator('app-zone-rows output')).toHaveText(['1', '0']);
  await expect(page).toHaveURL(/city=Caracas/);
});

test('a late row opens on the selected seat and is carried through confirmation', async ({
  page,
}) => {
  await page.goto('/events/noches-de-stand-up');
  const grid = page.locator('app-seat-plan');
  await expect(grid.getByRole('button')).toHaveCount(32);
  await expect(grid.getByRole('button', { name: 'Fila F, butaca 2' })).toBeEnabled();
  await expect(grid.getByRole('button', { name: 'Fila F, butaca 3' })).toHaveCount(0);
  await expect(grid.getByRole('button', { name: 'Fila C, butaca 2, ocupada' })).toBeDisabled();
  const seat = page.getByRole('button', { name: 'Fila E, butaca 2' });
  await seat.click();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.locator('app-checkout-page app-order-summary')).toContainText('Platea · E2');
  await page.locator('.booking summary').click();
  await expect(page.locator('app-seat-grid').getByText('Filas E – F')).toBeVisible();
  await expect(seat).toHaveAttribute('aria-pressed', 'true');
  await seat.press('Escape');
  await expect(page.locator('.booking summary')).toBeFocused();
  await page.getByRole('button', { name: /Usar referencia/ }).click();
  await page.getByRole('button', { name: /Simular pago aprobado/ }).click();
  await expect(page.getByRole('link', { name: /Butaca E2.*Ver entrada QR/ })).toBeVisible();
  await expect(page.locator('app-confirmation app-order-summary')).toContainText('Platea · E2');
});

test('other buyers see the same remaining capacity in the map and seat grid', async ({
  page,
  context,
}) => {
  await page.goto('/checkout/event-noches-stand-up?tt-standup-platea=B1');
  await expect(page.getByRole('timer')).toBeVisible();
  const second = await context.newPage();
  await second.route('https://images.unsplash.com/**', (route) => route.abort());
  await second.goto('/events/noches-de-stand-up');
  const zone = second.locator('app-seat-choices');
  const grid = second.locator('app-seat-plan');
  await expect(zone).toContainText('28 disponibles');
  await expect(grid.locator('button:enabled')).toHaveCount(28);
  await expect(grid.getByRole('button', { name: 'Fila B, butaca 1, reservada' })).toBeDisabled();
  await page.locator('.booking summary').click();
  await page.getByRole('button', { name: 'Quitar butaca B1' }).click();
  await expect(zone).toContainText('29 disponibles');
  await expect(grid.locator('button:enabled')).toHaveCount(29);
  await expect(grid.getByRole('button', { name: 'Fila B, butaca 1' })).toBeEnabled();
});
