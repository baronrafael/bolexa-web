import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test('the primary action guides the buyer without submitting an incomplete payment', async ({
  page,
}) => {
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  const admitted = await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1'));
  const action = page.locator('app-checkout-actions button');
  await expect(action).toContainText('Continuar al pago');
  await action.click();
  await expect(page.getByRole('group', { name: 'Método de pago' })).toBeFocused();
  await expect(page.locator('input[aria-invalid=true]')).toHaveCount(0);
  await expect(action).toContainText('Ingresar referencia');
  await action.press('Enter');
  const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
  await expect(reference).toBeFocused();
  await expect(reference).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[role=alert]')).toHaveCount(0);
  await reference.fill('   ');
  await expect(action).toContainText('Ingresar referencia');
  await reference.fill('TEST-2026');
  await expect(action).toContainText('Simular pago aprobado');
  await page.locator('.booking summary').click();
  await expect(action).toContainText('Listo');
  await expect(page.getByRole('button', { name: 'Simular pago rechazado' })).toBeDisabled();
  await action.click();
  await expect(page.locator('.booking summary')).toBeFocused();
  await expect(action).toContainText('Simular pago aprobado');
  expect(await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1'))).toBe(admitted);
});

test('the full mobile map clears the purchase bar and shares its quantity with the list', async ({
  page,
}, info) => {
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/events/caracas-music-fest');
  await enterSale(page);
  const zone = page.getByRole('region', { name: 'Elige tu zona' });
  await expect(zone).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (!info.project.name.endsWith('desktop')) {
    const box = await zone.boundingBox();
    const bar = await page.locator('app-zone-total').boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y);
    const left = await page.locator('.turn .brand-link').boundingBox();
    expect((await page.locator('app-zone-rows article').first().boundingBox())!.x).toBeCloseTo(
      left!.x,
      0,
    );
    expect((await page.locator('app-zone-total .breakdown').boundingBox())!.x).toBeCloseTo(
      left!.x,
      0,
    );
    expect((await page.locator('app-zone-banner .event-name').boundingBox())!.x).toBeCloseTo(
      left!.x,
      0,
    );
  }
  await zone.getByRole('button', { name: /General, ver detalles/ }).click();
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await add.click();
  await add.click();
  await expect(zone.getByRole('button', { name: /General, ver detalles/ })).toContainText('2');
  const total = page.locator('app-zone-total');
  await expect(total).toContainText('75,60');
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.locator('.booking app-event-summary')).toContainText('Caracas Music Fest');
  await expect(page.locator('app-order-summary')).toContainText('2 × General');
  await expect(page.locator('app-order-summary')).toContainText('75,60');
  await expect(page.locator('.payment-bar button')).toHaveCount(1);
});

test('shows adjacent seats before committing and preserves them in the editor', async ({
  page,
}) => {
  await page.goto('/events/noches-de-stand-up');
  await page.getByRole('button', { name: /Platea.*Ver butacas/ }).click();
  const choose = page.getByRole('button', { name: 'Elegir B3, B4' });
  await choose.press('Enter');
  await expect(page.getByRole('button', { name: 'En tu selección B3, B4' })).toBeDisabled();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.locator('app-order-summary')).toContainText('Platea · B3, B4');
  await page.locator('.booking summary').press('Enter');
  await expect(page.getByRole('button', { name: 'Fila B, butaca 4' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Quitar butaca B4' }).click();
  await expect(page.getByRole('button', { name: 'Cambiar a B3, B4' })).toBeEnabled();
  await page.getByRole('button', { name: /Listo.*28,08/ }).click();
  await expect(page.locator('app-order-summary')).not.toContainText('B4');
  await expect(page.getByRole('timer')).toBeVisible();
});

test('payment options reflow at double text size and clear the reference when changed', async ({
  page,
}, info) => {
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  const methods = page.getByRole('group', { name: 'Método de pago' });
  await expect(methods.getByRole('radio')).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  const input = page.getByRole('textbox', { name: 'Referencia de pago' });
  await page.getByRole('button', { name: 'Usar referencia de prueba' }).click();
  await expect(input).not.toHaveValue('');
  await methods.getByRole('radio', { name: 'Pago móvil' }).press('ArrowRight');
  await expect(methods.getByRole('radio', { name: 'Zelle' })).toBeChecked();
  await expect(input).toHaveValue('');
  await methods.getByRole('radio', { name: 'Tarjeta' }).check();
  await expect(input).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Simular pago aprobado/ })).toBeEnabled();
});
