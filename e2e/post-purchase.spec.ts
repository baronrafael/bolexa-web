import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

const paid = '/checkout/event-caracas-music-fest/confirmation/order-1001';

test('shows the correct pass after one purchase and links its receipt to a payment issue', async ({
  page,
}) => {
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Usar referencia de prueba' }).click();
  await main.getByRole('button', { name: /Simular pago aprobado/ }).click();
  await expect(main.getByRole('heading', { name: 'Tu entrada está lista' })).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').at(-1)!;
  await expect(main.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(1);
  await expect(main).not.toContainText('DEMO-');
  await expect(main.locator('app-order-summary')).toContainText('37,80');
  await main.getByRole('link', { name: /Informar un problema con la compra/ }).press('Enter');
  await expect(page.locator('#kind')).toHaveValue('payment');
  await expect(page.locator('#reference')).toHaveValue(id);
});

test('keeps keyboard focus after individual and bulk reads and opens the correct receipt', async ({
  page,
}) => {
  await page.goto('/notifications');
  const main = page.getByRole('main');
  const items = main.getByRole('article');
  const unread = main.getByRole('button', { name: /Sin leer/ });
  await unread.press('Enter');
  await expect(items).toHaveCount(2);
  const firstHeading = items.first().getByRole('heading');
  await expect(firstHeading).toHaveAccessibleName(
    /Sin leer · Pago confirmado · Caracas Music Fest/,
  );
  await expect(items.first()).toContainText('Zelle');
  await expect(items.last()).toContainText('Pago móvil');
  await items
    .first()
    .getByRole('button', { name: /Marcar como leída/ })
    .press('Enter');
  await expect(items).toHaveCount(1);
  await expect(items.first().getByRole('button')).toBeFocused();
  await main.getByRole('button', { name: /Marcar todas/ }).press('Enter');
  const show = main.getByRole('button', { name: 'Ver todas' });
  await expect(show).toBeFocused();
  await show.press('Enter');
  await expect(main.getByRole('button', { name: /Todas/ })).toBeFocused();
  await expect(items).toHaveCount(2);
  await page.reload();
  await expect(unread).toContainText('0');
  await expect(firstHeading).toHaveAccessibleName(/Leída · Pago confirmado · Caracas Music Fest/);
  await items
    .last()
    .getByRole('link', { name: /Ver orden/ })
    .click();
  await expect(page).toHaveURL(paid);
  await expect(main.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(2);
});

test('compares a pasted domain locally and ties each validation message to its field', async ({
  page,
}) => {
  await page.goto('/security/report');
  const address = page.getByLabel('Dirección sospechosa');
  const save = page.getByRole('button', { name: 'Guardar denuncia' });
  await address.fill('ejemplo');
  await expect(address).not.toHaveAttribute('aria-invalid', 'true');
  await save.click();
  await expect(address).toBeFocused();
  await expect(address).toHaveAccessibleDescription(/Escribe un dominio/);
  await address.fill('https://bolexa.netlify.app/aviso?dato=privado');
  await expect(page.locator('main')).toContainText('El dominio coincide');
  await address.fill('https://bolexa.netlify.app.ejemplo.test/aviso?dato=privado');
  const comparison = page.getByRole('main').getByRole('status');
  await expect(comparison).toContainText('Dominio diferente');
  await expect(comparison.locator('dd')).toHaveText([
    'bolexa.netlify.app.ejemplo.test',
    'bolexa.netlify.app',
  ]);
  await expect(comparison).not.toContainText('privado');
  await save.click();
  await expect(page.locator('#source')).toBeFocused();
  await expect(page.locator('#source')).toHaveAccessibleDescription('Selecciona un medio.');
  await page.locator('#source').selectOption('message');
  await save.click();
  await expect(page.getByRole('radio').first()).toBeFocused();
  await page.getByRole('radio').first().check();
  await save.click();
  await page.getByRole('button', { name: 'Iniciar revisión' }).click();
  await page.getByRole('button', { name: 'Marcar como resuelta' }).click();
  const choice = page.locator('#resolution');
  await expect(choice).toBeFocused();
  await expect(choice).toHaveAccessibleDescription('Selecciona cómo se resolvió el caso.');
  await choice.selectOption('reported');
  await expect(choice).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Marcar como resuelta' }).click();
  await expect(page.getByRole('heading', { name: 'Caso resuelto' })).toBeVisible();
  await page.getByRole('link', { name: /Notificaciones/ }).click();
  const first = page.getByRole('article').first();
  await expect(first).toContainText('Incidencia resuelta');
  await first.getByRole('link', { name: /Ver incidencia/ }).click();
  await expect(page.getByRole('heading', { name: 'Caso resuelto' })).toBeVisible();
});

test('keeps account margins and usable controls at 200% text', async ({ page }, info) => {
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  for (const route of [
    paid,
    '/notifications',
    '/security',
    '/security/report',
    '/security/new?ticket=ticket-1001',
    '/security/history?ticket=ticket-1001',
  ]) {
    await page.goto(route);
    const title = page.locator('main h1');
    await expect(title).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (info.project.name.endsWith('mobile')) {
      const mark = await page.locator('.shell-header .brand-link').boundingBox();
      expect((await title.boundingBox())!.x).toBeCloseTo(mark!.x, 0);
    }
    if (route === paid)
      await expect(page.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(2);
    if (route === '/security/report')
      await page.locator('#address').fill('https://' + 'test'.repeat(15) + '.ejemplo.test/');
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      route,
    ).toBeLessThanOrEqual(1);
  }
});
