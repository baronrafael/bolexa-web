import { expect, test, type Locator } from '@playwright/test';

async function visibleAboveDock(action: Locator) {
  await expect(action).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() =>
      action.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 3));
      }),
    )
    .toBe(true);
}

test('separates eligible passes from offers and preserves event and position while selling', async ({
  page,
}) => {
  const main = page.getByRole('main');
  const link = (name: RegExp) => main.getByRole('link', { name });
  await page.goto('/resale?event=event-caracas-music-fest');
  await expect(main).toContainText('Aún no hay ofertas para este evento');
  await expect(link(/Volver al evento/)).toHaveAttribute('href', '/events/caracas-music-fest');
  await link(/^Vender/).press('Enter');
  await expect(link(/^Vender/)).toHaveAttribute('aria-current', 'page');
  await expect(main.getByRole('article')).toHaveCount(1);
  await expect(link(/Revender entrada/)).toHaveCount(2);
  await expect(main).not.toContainText(/VIP|@example|BLX-/);
  await link(/Revender entrada/)
    .last()
    .press('Enter');
  await expect(page).toHaveURL(/ticket=ticket-1002/);
  await expect(main).toContainText('Entrada 2 de 2');
  await main.getByRole('button', { name: 'Publicar entrada' }).press('Enter');
  await expect(main.getByRole('heading', { name: 'Entrada publicada' })).toBeFocused();
  await link(/Mis entradas en reventa/).click();
  await expect(link(/Gestionar mi publicación/)).toHaveAttribute('href', /ticket=ticket-1002/);
  await expect(link(/Revender entrada/)).toHaveCount(1);
  await link(/^Comprar/).click();
  await expect(link(/Revisar oferta/)).toHaveCount(0);
  await expect(page).toHaveURL(/event=event-caracas-music-fest/);
  await link(/Ver mis publicaciones/).click();
  await link(/Gestionar mi publicación/).click();
  await main.getByRole('button', { name: 'Retirar publicación' }).click();
  await expect(main.getByRole('heading', { name: 'Publicación retirada' })).toBeFocused();
  await expect(link(/Ver mi entrada/)).toHaveAttribute('href', '/my-tickets/ticket-1002');
});

test('keeps both receipts after reload without exposing buyer details or a previous QR', async ({
  page,
}, info) => {
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name });
  const link = (name: RegExp) => main.getByRole('link', { name });
  const switchTo = async (name: RegExp) => {
    await page.getByRole('button', { name: /Comprador/ }).click();
    await page.getByRole('menuitemradio', { name }).click();
    await page.waitForURL('**/events');
  };
  await page.goto('/resale?ticket=ticket-1001');
  await page.evaluate(() => document.fonts.ready);
  await visibleAboveDock(button('Publicar entrada'));
  await button('Publicar entrada').click();
  await expect(main).toContainText('QR desactivado');
  await visibleAboveDock(button('Retirar publicación'));
  await switchTo(/Lucía/);
  await page.goto('/resale');
  await link(/Revisar oferta/).press('Enter');
  await expect(main.getByRole('heading', { name: 'Revisar compra' })).toBeFocused();
  await visibleAboveDock(button('Simular compra'));
  await button('Simular pago rechazado').click();
  await expect(main.getByRole('alert')).toBeFocused();
  await expect(main).toContainText('sigue en venta');
  await button('Simular compra').click();
  await expect(page).toHaveURL(/resale\?recibo=/);
  const url = page.url();
  await page.reload();
  await expect(main.getByRole('heading', { name: 'Compra confirmada' })).toBeVisible();
  await expect(main).toContainText('35,00');
  await expect(main).not.toContainText(/Andrea|@example|BLX-|order-1001/);
  await expect(link(/Ver mi entrada/)).toHaveAttribute('href', '/my-tickets/ticket-1001');
  await page.goto('/notifications');
  await link(/Ver recibo/).click();
  await expect(page).toHaveURL(url);
  await switchTo(/Andrea/);
  await page.goto('/notifications');
  await link(/Ver recibo/).click();
  await expect(page).toHaveURL(url);
  await expect(main.getByRole('heading', { name: 'Venta completada' })).toBeVisible();
  await expect(main).not.toContainText(/Lucía|@example|BLX-/);
  await expect(link(/Ver mi entrada/)).toHaveCount(0);
  await expect(link(/Historial de titularidad/)).toHaveAttribute(
    'href',
    '/security/history?ticket=ticket-1001',
  );
  await link(/Informar un problema de reventa/).click();
  await expect(page.locator('#kind')).toHaveValue('resale');
  await expect(page.locator('#reference')).toHaveValue('ticket-1001');
  await page.goto('/resale?recibo=unknown');
  await expect(main.getByRole('heading', { name: 'Recibo no disponible' })).toBeVisible();
  await expect(main).not.toContainText('35,00');
});

test('keeps resale readable at double text size and never offers the seller their own ticket', async ({
  page,
}, info) => {
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  const main = page.getByRole('main');
  await page.goto('/resale?vista=vender');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  const check = async () => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  };
  await expect(main.getByRole('article')).toHaveCount(1);
  await check();
  await main
    .getByRole('link', { name: /Revender entrada/ })
    .first()
    .click();
  await expect(main.getByRole('heading', { name: 'Revender entrada' })).toBeVisible();
  await check();
  await main.getByRole('button', { name: 'Publicar entrada' }).click();
  await expect(main).toContainText('QR desactivado');
  await check();
  await main.getByRole('link', { name: /Mis entradas en reventa/ }).click();
  await expect(main.getByRole('link', { name: /Gestionar mi publicación/ })).toBeVisible();
  await check();
  await main.getByRole('link', { name: /^Comprar/ }).click();
  await expect(main.getByRole('link', { name: /Revisar oferta/ })).toHaveCount(0);
  await check();
});

test('lets the seller withdraw at the event start when the public sale has closed', async ({
  page,
}) => {
  await page.goto('/resale?ticket=ticket-1001');
  const main = page.getByRole('main');
  const start = await main.locator('app-event-summary time').getAttribute('datetime');
  await main.getByRole('button', { name: 'Publicar entrada' }).click();
  await expect(main).toContainText('QR desactivado');
  await page.clock.setFixedTime(new Date(start!));
  await page.goto('/resale?vista=vender');
  await expect(main).toContainText('Publicación cerrada');
  await expect(main).not.toContainText('35,00');
  await main.getByRole('link', { name: /Gestionar mi publicación/ }).click();
  await expect(main.getByRole('heading', { name: 'Publicación cerrada' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Publicar entrada' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Retirar publicación' }).click();
  await main.getByRole('link', { name: 'Ver mi entrada' }).click();
  await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
});
