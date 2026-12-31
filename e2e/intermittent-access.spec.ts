import { expect, test } from '@playwright/test';
import { snapshotKey } from '../src/app/data-access/mock/demo-storage';

test('an issued QR survives repeated signal loss while transfers follow connectivity', async ({
  page,
  context,
}) => {
  await page.goto('/my-tickets/ticket-1001');
  const qr = page.getByAltText('Código QR de tu entrada');
  const transfer = page.getByRole('button', { name: 'Transferir entrada' });
  await expect(qr).toBeVisible();
  await expect(transfer).toBeVisible();
  const initial = await qr.getAttribute('src');
  expect(initial).toBeTruthy();
  try {
    for (let cycle = 0; cycle < 3; cycle++) {
      await context.setOffline(true);
      await expect(transfer).toHaveCount(0);
      await expect(qr).toHaveAttribute('src', initial!);
      await page.getByRole('button', { name: 'Ampliar QR' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await context.setOffline(false);
      await expect(transfer).toBeVisible();
      await expect(qr).toHaveAttribute('src', initial!);
    }
  } finally {
    await context.setOffline(false);
  }
  await page.reload();
  await expect(qr).toHaveAttribute('src', initial!);
});

test('running out of space at payment preserves the prior purchase and warns about the temporary one', async ({
  page,
}) => {
  test.setTimeout(90000);
  const checkout = '/checkout/event-final-temporada?tt-final-general=1';
  const approve = page.getByRole('button', { name: /Simular pago aprobado/ });
  const ref = page.getByRole('textbox', { name: 'Referencia de pago' });
  const link = page.getByRole('link', { name: /Ver entrada QR/ });
  const warning = page.getByText(/Este navegador no permite guardar la compra/);
  await page.goto(checkout);
  await ref.fill('PM-198306');
  await approve.click();
  await expect(link).toBeVisible();
  const receipt = page.url();
  const original = await link.getAttribute('href');
  await page.goto(checkout);
  await ref.fill('PM-198307');
  await expect(warning).toHaveCount(0);
  // A real quota boundary in this isolated test context. Limit the fill even on browsers without a quota.
  const filled = await page.evaluate((key) => {
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname))
      throw Error('Loopback only');
    if (!localStorage.getItem(key)) throw Error('Missing first purchase');
    let total = 0;
    for (let size = 512 * 1024; size >= 8; size /= 2) {
      const chunk = 'X'.repeat(size);
      while (total < 12 * 1024 * 1024) {
        try {
          localStorage.setItem('test-fill-' + total, chunk);
          total += size;
        } catch (err) {
          if (!(err instanceof DOMException) || err.name !== 'QuotaExceededError') throw err;
          break;
        }
      }
    }
    return total;
  }, snapshotKey);
  expect(filled).toBeLessThan(12 * 1024 * 1024);
  await approve.click();
  await expect(link).toBeVisible();
  await expect(warning).toBeVisible();
  await expect(link).not.toHaveAttribute('href', original!);
  await link.click();
  await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
  await expect(page.locator('app-offline-access')).toContainText('Acceso solo en esta pestaña');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('test-fill-')) localStorage.removeItem(key);
  });
  await page.goto(receipt);
  await expect(link).toHaveAttribute('href', original!);
  await expect(warning).toHaveCount(0);
});
