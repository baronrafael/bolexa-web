import { expect, test } from '@playwright/test';
import { chooseAccount } from '../scripts/demo-account.mjs';

const purchases = '/my-tickets?vista=compras';
test('matches each visible order number, method and total to its own receipt and support form', async ({
  page,
}) => {
  await page.goto(purchases);
  const main = page.getByRole('main');
  const rows = main.locator('.purchase');
  await expect(rows).toHaveCount(2);
  for (const [index, id, method, total] of [
    [0, 'order-1002', 'Zelle', '81,00'],
    [1, 'order-1001', 'Pago móvil', '75,60'],
  ] as const) {
    const row = rows.nth(index);
    await expect(row.getByText(id, { exact: true })).toBeVisible();
    await expect(row).toContainText(method);
    await expect(row).toContainText(total);
    await expect(row).toHaveAccessibleName(/Pagado.*Ver recibo/);
    await row.focus();
    await expect(row).toBeFocused();
    await row.press('Enter');
    await expect(main.getByRole('button', { name: 'Descargar PDF' })).toBeVisible();
    const summary = main.locator('aside');
    await expect(summary.getByText(id, { exact: true })).toBeVisible();
    await expect(summary).toContainText(total);
    await expect(summary).toContainText(method);
    await expect(
      summary.getByRole('link', { name: 'Informar un problema con la compra' }),
    ).toHaveAttribute('href', '/security/new?order=' + id);
    await page.goBack();
    await expect(page).toHaveURL(purchases);
    await expect(row).toContainText(id);
  }
});

test('keeps receipts legible when artwork fails and text is enlarged on a narrow phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.route('**/covers/caracas-music-fest-*', (r) => r.abort());
  await page.goto(purchases);
  const row = page.locator('.purchase').first();
  await expect(row.locator('img')).toHaveAttribute('src', '/event-cover.svg');
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  await expect(row).toContainText('order-1002');
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await row.getByText('Ver recibo').click();
  await expect(page).toHaveURL(/confirmation\/order-1002$/);
});

test('switching buyers clears order information and explains transferred tickets', async ({
  page,
}) => {
  await page.goto(purchases);
  const main = page.getByRole('main');
  await expect(main.locator('.purchase')).toHaveCount(2);
  await chooseAccount(page, /Lucía/);
  await page.locator('.spotlight h1').waitFor();
  await page.goto(purchases);
  await expect(main.getByRole('heading', { name: 'Todavía no tienes compras' })).toBeVisible();
  await expect(main).not.toContainText(/order-100|Zelle|Andrea|Ver recibo/);
  await expect(main.locator('a[href^="/checkout/"]')).toHaveCount(0);
  await main.getByRole('complementary').getByRole('link', { name: 'Activas' }).click();
  await expect(page).toHaveURL(/my-tickets$/);
  await expect(main.getByText('No tienes entradas activas')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(purchases);
  await main.getByRole('link', { name: 'Explorar eventos' }).click();
  await expect(page).toHaveURL(/\/events\/?$/);
});
