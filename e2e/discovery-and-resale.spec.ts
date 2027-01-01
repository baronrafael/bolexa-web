import { chooseAccount, openHome, enterHome } from '../scripts/demo-account.mjs';
import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
});

test('featured alternatives fit above the dock and the quoted price carries through to checkout', async ({
  page,
}) => {
  await openHome(page);
  const hero = page.getByRole('region', { name: 'Eventos destacados' });
  const heading = hero.getByRole('heading', { level: 1 });
  const choices = page.getByRole('group', { name: 'Elegir evento destacado' }).getByRole('button');
  await expect(choices).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);
  const alternate = choices.first();
  await expect(alternate).toBeInViewport({ ratio: 1 });
  expect(
    await alternate.evaluate((row) => {
      const box = row.getBoundingClientRect();
      return row.contains(document.elementFromPoint(box.x + box.width / 2, box.bottom - 2));
    }),
  ).toBe(true);
  await alternate.press('Enter');
  await expect(heading).toHaveText('Lecheria 10K');
  await expect(heading).toBeFocused();
  await choices.filter({ hasText: 'Caracas Music Fest' }).click();
  await expect(heading).toHaveText('Caracas Music Fest');
  await expect(hero).toContainText('Servicio incluido');
  await expect(hero).toContainText('37,80');
  await hero.getByRole('link', { name: /Ver fila virtual/ }).click();
  await enterSale(page);
  const general = page
    .getByRole('region', { name: 'Elige tu zona' })
    .getByRole('button', { name: /General, ver detalles/ });
  await general.click();
  await expect(page.getByRole('button', { name: /General.*37,80/ })).toBeVisible();
  await page.getByRole('button', { name: 'Agregar entrada General' }).click();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.locator('app-order-summary .grand-total')).toContainText('37,80');
});

test('changing the featured event keeps its new title in view and clear of the date', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await openHome(page);
    const title = page.locator('.spotlight h1');
    const date = page.locator('.spotlight app-ticket-date');
    const choices = page.getByRole('group', { name: 'Elegir evento destacado' });
    await expect(title).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const name of ['Lecheria 10K', 'Noches de Stand-Up', 'Caracas Music Fest']) {
      const choice = choices.getByRole('button').filter({ hasText: name });
      await choice.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await choice.press('Enter');
      await expect(title).toHaveText(name);
      await expect(title).toBeFocused();
      await expect(title).toBeInViewport({ ratio: 1 });
      const stamp = (await date.boundingBox())!;
      expect((await title.boundingBox())!.y).toBeGreaterThan(stamp.y + stamp.height);
    }
  }
});

test('personalized discovery, keyboard suggestions and catalog return path', async ({ page }) => {
  await openHome(page);
  await page.getByText('Personalizar portada').click();
  await page.getByLabel('Ubicación favorita').selectOption('Lecheria');
  const featured = page.getByRole('heading', { level: 1 });
  await expect(featured).toHaveText('Lecheria 10K');
  await expect(page.locator('app-event-collections ol')).toContainText('Tu ciudad');
  await page.reload();
  await enterHome(page);
  await expect(featured).toHaveText('Lecheria 10K');
  await expect(page.locator('link[data-first-cover]')).toHaveCount(0);
  const search = page.getByRole('combobox', { name: /Buscar por evento/ });
  await search.fill('cá');
  await expect(search).toHaveAttribute('aria-expanded', 'true');
  await search.press('ArrowDown');
  await expect(page.getByRole('option', { selected: true }).and(page.locator('li'))).toContainText(
    'Caracas Music Fest',
  );
  await search.press('Escape');
  await expect(search).toHaveValue('cá');
  await expect(search).toHaveAttribute('aria-expanded', 'false');
  await search.press('ArrowDown');
  await search.press('Enter');
  await page.waitForURL('**/events/caracas-music-fest?*');
  await page.getByRole('link', { name: 'Volver a eventos' }).click();
  await expect(page.getByRole('combobox', { name: 'Buscar evento o lugar' })).toHaveValue('cá');
});

test('combined filters apply to the same tier and survive suggestion navigation', async ({
  page,
  hasTouch,
}, testInfo) => {
  await page.goto('/events');
  const filters = page.getByRole('button', { name: /^Filtros/ });
  if (testInfo.project.name.endsWith('mobile')) await filters.click();
  const limit = page.getByLabel('Precio por entrada');
  await limit.selectOption('20');
  await page.getByLabel('Con butacas numeradas').check();
  await expect(page).toHaveURL(/seated=1/);
  await expect(page.locator('app-event-card')).toHaveCount(0);
  await limit.selectOption('40');
  const card = page.locator('app-event-card');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('28,08');
  const search = page.getByRole('combobox', { name: 'Buscar evento o lugar' });
  await search.fill('stand');
  const option = page.getByRole('listbox').getByRole('option');
  await expect(option).toHaveCount(1);
  if (hasTouch) await option.tap();
  else await option.click();
  await page.waitForURL('**/events/noches-de-stand-up?*');
  await page.getByRole('link', { name: 'Volver a eventos' }).click();
  await expect(page).toHaveURL(/budget=40&seated=1/);
  await expect(card).toHaveCount(1);
  if (testInfo.project.name.endsWith('mobile')) {
    await page.getByRole('button', { name: 'Quitar filtro Butacas numeradas' }).click();
    await expect(page).not.toHaveURL(/seated=1/);
    await expect(card).toContainText('19,44');
  }
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page).toHaveURL(/\/events$/);
});

test('seller withdraws, relists and transfers the only admission after simulated payment', async ({
  page,
}) => {
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const link = (name: string | RegExp) => page.getByRole('link', { name });
  const qr = page.getByAltText('Código QR de tu entrada');
  const path = '/my-tickets/ticket-1001';
  const code = async () => {
    await page.getByText('Ver código manual').click();
    return page.locator('details p.select-all').innerText();
  };
  const switchTo = async (name: RegExp) => {
    await chooseAccount(page, name);
  };
  const publish = async () => {
    await link('Revender entrada').click();
    await expect(page.locator('main')).toContainText('35,00');
    await expect(page.locator('main')).toContainText('bolexa.netlify.app');
    await button('Publicar entrada').click();
    await link('Ver mi entrada').click();
    await expect(page.locator('app-qr-ticket-card')).toContainText('En reventa');
    await expect(qr).toHaveCount(0);
    await expect(page.getByText('Transferir entrada', { exact: true })).toHaveCount(0);
  };
  await page.goto(path);
  const oldCode = await code();
  await publish();
  await link('Gestionar reventa').click();
  await button('Retirar publicación').click();
  await link('Ver mi entrada').click();
  const restored = await code();
  expect(restored).not.toBe(oldCode);
  await publish();
  await switchTo(/Lucía/);
  await page.goto('/events/caracas-music-fest');
  await link(/Ver reventa de este evento/).click();
  await link('Revisar oferta').click();
  await page.waitForURL((url) => url.searchParams.has('offer'));
  await expect(page.getByRole('heading', { name: 'Revisar compra' })).toBeVisible();
  const offerUrl = page.url();
  await expect(page.locator('main')).not.toContainText(/Andrea|@example|BLX-/);
  await button('Simular pago rechazado').click();
  await expect(page.getByRole('alert')).toContainText('sigue en venta');
  await button('Simular compra').click();
  await link('Ver mi entrada').click();
  const buyerCode = await code();
  expect([oldCode, restored]).not.toContain(buyerCode);
  await expect(page.locator('app-qr-ticket-card')).toContainText('Lucía');
  await link(/Historial de titularidad/).click();
  await expect(page.locator('app-activity-timeline')).toContainText('Compraste en reventa');
  await expect(page.locator('app-activity-timeline')).toContainText('35,00');
  await expect(page.locator('main')).not.toContainText(/Andrea|@example|BLX-/);
  await page.goto(offerUrl);
  await expect(page.locator('main')).toContainText('ya no está disponible');
  await expect(button('Simular compra')).toHaveCount(0);
  await switchTo(/Andrea/);
  await page.goto('/notifications');
  await expect(page.getByRole('heading', { name: /Venta simulada/ })).toBeVisible();
  await page.goto('/security/history?ticket=ticket-1001');
  await expect(page.locator('app-activity-timeline')).toContainText('Vendiste la entrada');
  await expect(page.locator('main')).not.toContainText(/Lucía|@example|BLX-/);
  await expect(link('Ver mi entrada')).toHaveCount(0);
  await page.goto(path);
  await expect(page.locator('app-empty-state')).toBeVisible();
  await expect(qr).toHaveCount(0);
});

test('withdrawing a listing closes a pending purchase in another tab', async ({
  page,
  context,
}) => {
  await page.goto('/resale?ticket=ticket-1001');
  await page.getByRole('button', { name: 'Publicar entrada' }).click();
  await page.getByRole('link', { name: 'Ver mi entrada' }).click();
  await page.getByRole('link', { name: 'Gestionar reventa' }).click();
  const buyer = await context.newPage();
  await buyer.route('https://images.unsplash.com/**', (route) => route.abort());
  await buyer.goto('/resale');
  await chooseAccount(buyer, /Lucía/);
  await buyer.goto('/resale');
  await buyer.getByRole('link', { name: 'Revisar oferta' }).click();
  await expect(buyer.getByRole('button', { name: 'Simular compra' })).toBeVisible();
  await page.getByRole('button', { name: 'Retirar publicación' }).click();
  await expect(buyer.locator('main')).toContainText('ya no está disponible');
  await expect(buyer.getByRole('button', { name: 'Simular compra' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver mi entrada' }).click();
  await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
});
