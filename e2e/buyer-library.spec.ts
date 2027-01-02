import { waitForSnapshot } from './demo-state';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
});

test('distinguishes the QR for each pass and keeps history separate from purchases', async ({
  page,
}) => {
  await page.goto('/my-tickets');
  const main = page.getByRole('main');
  const tabs = main.getByRole('navigation', { name: 'Secciones de mis entradas' });
  const passes = main.getByRole('link', { name: /Ver QR/ });
  await expect(passes).toHaveCount(2);
  await expect(passes.first()).toHaveAccessibleName(/1 de 2/);
  await expect(passes.last()).toHaveAccessibleName(/2 de 2/);
  await passes.last().click();
  await expect(page).toHaveURL(/ticket-1002$/);
  await expect(main.getByAltText('Código QR de tu entrada')).toBeVisible();
  await page.goBack();
  await tabs.getByRole('link', { name: /Historial/ }).click();
  await expect(main.getByRole('link', { name: /Usada.*Ver detalle/ })).toBeVisible();
  await expect(passes).toHaveCount(0);
  await tabs.getByRole('link', { name: /Compras/ }).click();
  await expect(tabs.getByRole('link', { name: /Compras/ })).toHaveAttribute('aria-current', 'page');
  await expect(main.locator('.purchase')).toHaveCount(2);
  await expect(main.locator('.purchase').first()).toContainText('Zelle');
  await main.getByRole('link', { name: /Orden order-1002.*Ver recibo/ }).click();
  await expect(page).toHaveURL(/confirmation\/order-1002$/);
  await expect(main.getByRole('link', { name: /Usada.*Ver detalle/ })).toBeVisible();
  await expect(main.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(0);
  await main.getByRole('link', { name: /Mis compras/ }).click();
  await main.getByRole('link', { name: /Orden order-1001.*Ver recibo/ }).click();
  await expect(main.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(2);
});

test('keeps the saved price and restores a removed favorite in place', async ({ page }) => {
  const main = page.getByRole('main');
  await page.goto('/events');
  const buttons = main.getByRole('button', { name: /^Favorito:/ });
  for (let i = 0; i < 4; i++) {
    await buttons.nth(i).click();
    await expect(buttons.nth(i)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByRole('link', { name: 'Favoritos', exact: true }).first().click();
  await expect(main.locator('article')).toHaveCount(4);
  const link = main.getByRole('link', { name: /Caracas Music Fest/ });
  await expect(link).toContainText('37,80');
  await expect(link).toHaveAttribute('href', /from=favorites/);
  const last = buttons.last();
  const name = await last.getAttribute('aria-label');
  await last.click();
  const undo = main.getByRole('button', { name: 'Deshacer' });
  await expect(undo).toBeFocused();
  await expect(undo).toBeInViewport();
  await expect(main.locator('article')).toHaveCount(3);
  await undo.press('Enter');
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute('aria-label', name!);
  await page.reload();
  await expect(main.locator('article')).toHaveCount(4);
  await link.click();
  await main.getByRole('link', { name: /Volver a favoritos/i }).click();
  await expect(page).toHaveURL(/\/favorites$/);
});

test('buyer pages align with the profile and reflow at double text size', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name.endsWith('mobile'))
    await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/events');
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Favorito:/ })
    .first()
    .click();
  // This check forces a full navigation. Wait until the first device save finishes.
  await waitForSnapshot(page);
  for (const url of [
    '/my-tickets',
    '/my-tickets?vista=historial',
    '/my-tickets?vista=compras',
    '/favorites',
  ]) {
    await page.goto(url);
    await expect(page.locator('main h2').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (testInfo.project.name.endsWith('mobile')) {
      const offsets = await page.evaluate(() =>
        ['.brand-link', 'main h1', 'main nav,main article'].map(
          (s) => document.querySelector(s)?.getBoundingClientRect().left,
        ),
      );
      expect(offsets, url).toEqual([16, 16, 16]);
    }
    await page.addStyleTag({ content: 'html {font-size:200%!important}' });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      url,
    ).toBeLessThanOrEqual(1);
  }
});
