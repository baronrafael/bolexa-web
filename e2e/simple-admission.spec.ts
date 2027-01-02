import { expect, test, type Page } from '@playwright/test';

const event = '/events/final-de-temporada/';
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const buy = (page: Page) => page.getByRole('link', { name: 'Continuar', exact: true });
const quantity = (page: Page) => page.locator('app-ticket-options output');
const first = (page: Page) => button(page, 'Agregar 1 entrada');

test('one explicit choice unlocks checkout and the same price survives reload and the return trip', async ({
  page,
  hasTouch,
}) => {
  await page.goto(event + '?city=Barquisimeto');
  await expect(quantity(page)).toHaveText('0');
  await expect(buy(page)).toHaveCount(0);
  await expect(page.locator('app-sale-queue, app-seat-grid, app-zone-map')).toHaveCount(0);
  const title = page.locator('app-simple-admission h1');
  await page.evaluate(() => document.fonts.ready);
  const before = await title.boundingBox();
  if (hasTouch) await first(page).tap();
  else await first(page).press('Enter');
  await expect(quantity(page)).toHaveText('1');
  await expect(buy(page)).toBeFocused();
  await expect(page.locator('.summary')).toContainText('21,60');
  await button(page, 'Agregar entrada General').press('Enter');
  await expect(page).toHaveURL(/tt-final-general=2/);
  await expect(quantity(page)).toHaveText('2');
  expect(await title.boundingBox()).toEqual(before);
  await page.reload();
  await expect(quantity(page)).toHaveText('2');
  await expect(page.locator('.summary')).toContainText('43,20');
  if (hasTouch) await button(page, /Ver desglose/).click();
  await expect(page.locator('.sum').first()).toContainText('40,00');
  await expect(page.locator('.sum').last()).toContainText('3,20');
  await buy(page).click();
  await expect(page.locator('app-order-summary')).toContainText('43,20');
  await page.getByRole('link', { name: 'Volver al evento' }).click();
  await expect(quantity(page)).toHaveText('2');
  await expect(page).toHaveURL(/city=Barquisimeto/);
  if (hasTouch) {
    const toggle = button(page, /Ver desglose/);
    await toggle.press('Enter');
    await button(page, 'Vaciar selección').press('Escape');
    await expect(toggle).toBeFocused();
    await toggle.click();
  }
  await button(page, 'Vaciar selección').click();
  await expect(first(page)).toBeFocused();
  await expect(quantity(page)).toHaveText('0');
  await expect(page).not.toHaveURL(/tt-final-general/);
  await expect(page).toHaveURL(/city=Barquisimeto/);
  await expect(buy(page)).toHaveCount(0);
});

test('the last decrement clears checkout even after rapid increments and the back link keeps favorites', async ({
  page,
}) => {
  await page.goto(event + '?from=favorites&tt-final-general=-1');
  await expect(quantity(page)).toHaveText('0');
  const plus = button(page, 'Agregar entrada General');
  await plus.dblclick();
  await expect(quantity(page)).toHaveText('2');
  await expect(buy(page)).toHaveAttribute('href', /tt-final-general=2/);
  const minus = button(page, /Quitar entrada General/);
  await minus.dblclick();
  await expect(minus).toBeDisabled();
  await expect(page).not.toHaveURL(/tt-final-general/);
  await expect(buy(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Volver a favoritos' }).click();
  await expect(page).toHaveURL(/\/favorites\/?$/);
});

test('the calendar, directions and resale point to this event even without the photo', async ({
  page,
}) => {
  await page.route('**/covers/*.avif', (route) => route.abort());
  await page.goto(event);
  const poster = page.locator('app-simple-admission .photo img');
  await expect(poster).toHaveAttribute('src', '/event-cover.svg');
  await expect(first(page)).toBeEnabled();
  const calendar = page.getByRole('link', { name: /Agregar al calendario/ });
  await expect(calendar).toHaveAttribute('download', 'final-de-temporada.ics');
  const contents = decodeURIComponent((await calendar.getAttribute('href'))!);
  expect(contents).toContain('SUMMARY:Final de Temporada');
  expect(contents).toContain('DTSTART:20270321T210000Z');
  const map = page.getByRole('link', { name: /Ver mapa/ });
  expect(decodeURIComponent((await map.getAttribute('href'))!)).toContain(
    'destination=Domo Bolivariano, Av. Libertador, Barquisimeto',
  );
  await expect(map).toHaveAttribute('rel', 'noopener noreferrer');
  await page.getByRole('link', { name: /Ver reventa de este evento/ }).click();
  await expect(page).toHaveURL(/resale\/?\?event=event-final-temporada/);
});

test('small screens and text zoom keep the counter and action reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(event);
  await expect(first(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
  for (const zoom of [100, 200]) {
    await page.locator('html').evaluate((el, percent) => (el.style.fontSize = percent + '%'), zoom);
    const title = page.locator('app-simple-admission h1');
    expect(
      await title.evaluate((el) => {
        const node = el.firstChild!;
        const word = document.createRange();
        word.setStart(node, node.textContent!.lastIndexOf(' ') + 1);
        word.setEnd(node, node.textContent!.length);
        return word.getClientRects().length;
      }),
    ).toBe(1);
    const plus = button(page, 'Agregar entrada General');
    await plus.click();
    await expect(quantity(page)).toHaveText('1');
    if (zoom === 100) {
      await button(page, /Ver desglose/).click();
      const summary = await page.locator('.summary').boundingBox();
      const controls = await page.locator('.controls').boundingBox();
      expect(controls!.y + controls!.height).toBeLessThanOrEqual(summary!.y);
      await button(page, /Ocultar desglose/).click();
    }
    await buy(page).scrollIntoViewIfNeeded();
    await expect(buy(page)).toBeInViewport({ ratio: 0.95 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await button(page, /Quitar entrada General/).click();
    await expect(first(page)).toBeEnabled();
  }
});
