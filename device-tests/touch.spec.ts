import { test, expect, devices } from '@playwright/test';

test('buy two passes by touch, rotate during payment and switch QR codes without signal', async ({
  page,
  context,
  viewport,
  hasTouch,
}, info) => {
  expect(hasTouch).toBe(true);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const fits = async () => {
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(1);
  };
  await page.goto('/events/final-de-temporada');
  const add = button('Agregar entrada General');
  await add.tap();
  await add.tap();
  await expect(page.locator('app-ticket-options output').first()).toHaveText('2');
  await fits();
  await page.getByRole('link', { name: 'Continuar', exact: true }).tap();
  const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
  await reference.tap();
  await reference.fill('PM-147136');
  await page.setViewportSize(devices[info.project.name + ' landscape'].viewport);
  await expect(reference).toHaveValue('PM-147136');
  await expect(page.locator('app-order-summary')).toContainText('2 × General');
  await fits();
  await button(/Simular pago aprobado/).tap();
  const receipts = page.getByRole('link', { name: /Ver entrada QR/ });
  await expect(receipts).toHaveCount(2);
  await page.setViewportSize(viewport!);
  await fits();
  await receipts.first().tap();
  const qr = page.getByAltText('Código QR de tu entrada');
  await expect(qr).toBeVisible();
  const first = await qr.getAttribute('src');
  await context.setOffline(true);
  try {
    await expect(button('Transferir entrada')).toHaveCount(0);
    await button('Ampliar QR').tap();
    const dialog = page.getByRole('dialog', { name: 'Código de acceso' });
    const expanded = dialog.getByAltText('Código QR ampliado');
    await expect(expanded).toHaveAttribute('src', first!);
    await dialog.getByRole('link', { name: 'Entrada siguiente' }).tap();
    await expect(dialog).toContainText('2 de 2');
    await expect(expanded).not.toHaveAttribute('src', first!);
    await fits();
    await dialog.getByRole('button', { name: 'Cerrar' }).tap();
  } finally {
    await context.setOffline(false);
  }
  await expect(button('Transferir entrada')).toBeVisible();
  await page.reload();
  await expect(qr).toBeVisible();
  await expect(qr).not.toHaveAttribute('src', first!);
  expect(errors).toEqual([]);
});
