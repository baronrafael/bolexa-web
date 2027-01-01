import { openHome } from '../scripts/demo-account.mjs';
import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test, type Page } from '@playwright/test';
import { createInitialMockDatabase } from '../src/app/data-access/mock/mock-data';

const event = '/organizer/events/event-caracas-music-fest';
const checkout = '/checkout/event-caracas-music-fest?tt-cmf-general=1';

async function organizer(page: Page) {
  await page.addInitScript(() =>
    sessionStorage.setItem('bolexa.current-user-id.v1', 'user-producciones-avila'),
  );
}

for (const group of ['Categorías', 'Elegir colección'])
  test(group + ' stays inside the strip while tabbing in either direction', async ({ page }) => {
    if (page.viewportSize()!.width < 500) await page.setViewportSize({ width: 320, height: 680 });
    await openHome(page);
    const strip = page.getByRole('group', { name: group });
    await strip.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const items = strip.getByRole('button');
    await items.first().focus();
    const y = await page.evaluate(() => scrollY);
    const count = await items.count();
    expect(count).toBeGreaterThan(3);
    for (const step of [1, -1]) {
      for (let i = step === 1 ? 1 : count - 2; i >= 0 && i < count; i += step) {
        await page.keyboard.press(step === 1 ? 'Tab' : 'Shift+Tab');
        const button = items.nth(i);
        await expect(button).toBeFocused();
        const visible = await button.evaluate((e) => {
          const item = e.getBoundingClientRect();
          const strip = e.parentElement!;
          const bounds =
            getComputedStyle(strip).overflowX === 'visible'
              ? { left: 0, right: innerWidth }
              : strip.getBoundingClientRect();
          return item.left >= bounds.left + 4 && item.right <= bounds.right - 4;
        });
        expect(visible).toBe(true);
        expect(await page.evaluate(() => scrollY)).toBe(y);
      }
    }
  });

test('the poster selection and upcoming events are distinct, and only paid tickets rank', async ({
  page,
}) => {
  await openHome(page);
  await expect(page.locator('.spotlight h1')).toBeVisible();
  const tabs = page.getByRole('group', { name: 'Elegir colección' });
  await tabs.getByRole('button', { name: 'Más vendidos' }).click();
  const ranked = page.locator('app-event-collections .rank');
  await expect(ranked).toHaveCount(1);
  await expect(page.locator('app-event-collections ol')).toContainText('Caracas Music Fest');
  const shown = await page.locator('.posters b').allTextContents();
  const cards = page.locator('app-event-card h3');
  await expect(cards).toHaveCount(4);
  const names = [...shown, ...(await cards.allTextContents())].map((s) => s.trim());
  expect(new Set(names).size).toBe(7);
  const price = page.getByRole('button', { name: 'Hasta US$20' });
  await tabs.getByRole('button').nth(-2).focus();
  await page.keyboard.press('Tab');
  await expect(price).toBeFocused();
  await price.press('Enter');
  await expect(price).toHaveAttribute('aria-pressed', 'true');
  await expect(price).toBeInViewport({ ratio: 1 });
  const search = page.getByRole('combobox', { name: /Buscar por evento/ });
  await search.fill('ca');
  await expect(page.locator('app-event-card h2').first()).toHaveText('Caracas Music Fest');
  await expect(page.locator('app-event-card h3')).toHaveCount(0);
  await search.fill('inexistente-000');
  await expect(
    page.getByRole('heading', { level: 2, name: 'No encontramos eventos' }),
  ).toBeVisible();
});

test('empty destinations provide one main heading in every workspace', async ({ page }) => {
  for (const [path, account] of [
    ['/ruta-inexistente', 'user-andrea'],
    ['/access-denied', 'user-andrea'],
    ['/security/incidents/inexistente', 'user-andrea'],
    ['/events/inexistente', 'user-andrea'],
    ['/my-tickets/inexistente', 'user-andrea'],
    ['/checkout/event-caracas-music-fest/confirmation/inexistente', 'user-andrea'],
    ['/scan/events/inexistente', 'user-carlos-entrada'],
    ['/organizer/events/inexistente', 'user-producciones-avila'],
  ]) {
    await page.addInitScript(
      ([path, id]) => {
        if (location.pathname === path) sessionStorage.setItem('bolexa.current-user-id.v1', id);
      },
      [path, account],
    );
    await page.goto(path);
    await expect(page.locator('app-empty-state h1')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  }
});

test('approval and rejection start at the heading and return to their trigger', async ({
  page,
}) => {
  await organizer(page);
  const data = createInitialMockDatabase();
  const order = data.orders.find((o) => o.id === 'order-1001')!;
  order.status = 'manual_review';
  data.tickets = data.tickets.filter((t) => t.orderId !== order.id);
  await page.addInitScript(
    (data) => localStorage.setItem('bolexa.mock-db.v1', JSON.stringify(data)),
    data,
  );
  if (page.viewportSize()!.width < 500) await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(event + '/orders');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  for (const name of ['Aprobar pago', 'Rechazar']) {
    const trigger = page.getByRole('button', { name, exact: true });
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog');
    const title = dialog.getByRole('heading', { level: 2 });
    await expect(title).toBeFocused();
    await expect(title).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
    const back = dialog.getByRole('button', { name: 'Volver' });
    await expect(back).toBeFocused();
    await expect(back).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(dialog).toBeHidden();
  }
});

test('tier errors describe only their control and disappear after correction', async ({ page }) => {
  await organizer(page);
  await page.goto(event + '/edit');
  const price = page.getByRole('spinbutton', { name: /Precio base/ }).first();
  const count = page.getByRole('spinbutton', { name: 'Cupos totales' }).first();
  await price.fill('-1');
  await page.getByRole('button', { name: 'Revisar cambios' }).click();
  await expect(price).toBeFocused();
  for (const value of ['-1', '1.234']) {
    await price.fill(value);
    await expect(price).toHaveAccessibleDescription(/dos decimales/);
    await expect(page.getByText(/dos decimales/)).toHaveCount(1);
    await expect(page.getByText(/dos decimales/)).toBeInViewport();
    await expect(page.locator('#inventory-error')).toHaveCount(0);
  }
  await price.fill('22.50');
  await expect(price).toHaveAccessibleDescription('');
  await count.fill('1');
  await expect(count).toHaveAccessibleDescription(/cupos ocupados/);
  await expect(price).toHaveAttribute('aria-invalid', 'false');
  await count.fill('250');
  await expect(count).toHaveAccessibleDescription('');
  const names = page.getByRole('textbox', { name: 'Nombre', exact: true });
  await names.nth(1).fill((await names.first().inputValue()).toLowerCase());
  await expect(names.nth(1)).toHaveAccessibleDescription(/nombre diferente/);
  await names.nth(1).fill('General');
  await expect(page.locator('app-ticket-tier-editor [aria-invalid=true]')).toHaveCount(0);
});

test('the organizer layout responds to viewport size and enlarged text', async ({ page }) => {
  await organizer(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [path, selector] of [
    ['ticket-types', 'app-ticket-types .layout'],
    ['reports', 'app-reports .charts'],
  ]) {
    await page.goto(event + '/' + path);
    const columns = await page
      .locator(selector)
      .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' '));
    expect(columns).toHaveLength(2);
  }
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(event + '/edit');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await expect(page.getByRole('complementary', { name: 'Vista previa del evento' })).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Navegación del organizador' }),
  ).toBeVisible();
  const jumps = page.locator('.editor-jumps');
  expect(
    await jumps.evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ')),
  ).toHaveLength(2);
  expect(
    await page.locator('#preview').evaluate((e) => e.scrollHeight - e.clientHeight),
  ).toBeLessThanOrEqual(1);
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).nth(1).fill('General central');
  const label = page.locator('.zone-position').last().locator('span').nth(1);
  expect(
    await label.evaluate((e) => e.clientHeight / parseFloat(getComputedStyle(e).lineHeight)),
  ).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Acercar al escenario General central' }).press('Enter');
  await expect(page.locator('.zone-position').first()).toBeFocused();
  await expect(page.locator('.zone-position').first()).toContainText('General central');
  await page.getByRole('button', { name: 'Revisar cambios' }).click();
  await expect(page.getByRole('dialog').locator('h2')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Seguir editando' })).toBeFocused();
});

test('mobile gutters and touch targets hold up at the smallest widths', async ({ page }) => {
  for (const [width, gutter] of [
    [320, 16],
    [390, 20],
    [430, 24],
  ]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/sell', '/access-denied']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      expect((await page.locator('.shell-header .brand-link').boundingBox())!.x).toBe(gutter);
    }
  }
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(checkout);
    if (width === 320) await enterSale(page);
    await expect(page.locator('app-checkout-actions').first()).toBeAttached();
    const boxes = await page.locator('.shell-header :is(a,button):visible').evaluateAll((nodes) =>
      nodes.map((e) => {
        const { width, height } = e.getBoundingClientRect();
        return [width, height];
      }),
    );
    expect(boxes).toHaveLength(2);
    await expect(
      page.locator('.shell-header').getByRole('link', { name: 'Volver al evento' }),
    ).toBeVisible();
    // Firefox can report a 44px layout as 43.99997 CSS pixels.
    for (const [w, h] of boxes)
      expect(Number(Math.min(w, h).toFixed(3))).toBeGreaterThanOrEqual(44);
    await page.goto('/events/noches-de-stand-up');
    const seats = page.locator('.seats').first();
    const seat = seats.locator('button:enabled').last();
    const box = await seat.boundingBox();
    expect(Number(Math.min(box!.width, box!.height).toFixed(3))).toBeGreaterThanOrEqual(44);
    await seat.click();
    await expect(seats.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(seat).toHaveAttribute('aria-pressed', 'true');
  }
});
