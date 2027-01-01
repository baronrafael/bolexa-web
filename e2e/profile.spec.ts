import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
  await page.addInitScript(() => sessionStorage.setItem('bolexa.current-user-id.v1', 'user-lucia'));
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Mi perfil' })).toBeVisible();
});

test('keeps the profile shortcuts aligned and usable at large text sizes', async ({
  page,
}, testInfo) => {
  const main = page.getByRole('main');
  await expect(main.locator('form')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  if (testInfo.project.name.endsWith('mobile')) {
    for (const [width, gutter] of [
      [320, 16],
      [360, 16],
      [390, 20],
      [412, 20],
      [430, 24],
    ]) {
      await page.setViewportSize({ width, height: 740 });
      const edges = await page.evaluate(() => {
        const left = (selector: string) =>
          document.querySelector(selector)?.getBoundingClientRect().left;
        return [
          left('.brand-link'),
          left('main h1'),
          left('main nav a svg'),
          left('main nav a span'),
          left('main a[href="/sell"] span'),
        ];
      });
      expect(edges).toEqual([gutter, gutter, gutter, gutter + 32, gutter + 32]);
    }
    await page.setViewportSize({ width: 320, height: 680 });
  }
  for (const path of ['/profile', '/profile/edit', '/profile/payment']) {
    if (path !== '/profile') await page.goto(path);
    await expect(main.locator('h1')).toBeVisible();
    await page.addStyleTag({ content: 'html {font-size: 200% !important;}' });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      path,
    ).toBeLessThanOrEqual(1);
  }
});

test('protects the draft, validates contact details and saves for the next purchase', async ({
  page,
}) => {
  const main = page.getByRole('main');
  const edit = main.getByRole('link', { name: 'Editar datos' });
  await edit.click();
  await expect(page).toHaveURL(/\/profile\/edit$/);
  await page.goBack();
  await edit.click();
  const buyer = page.locator('[name=buyer-name]');
  const email = page.locator('[name=buyer-email]');
  const save = main.getByRole('button', { name: 'Guardar cambios' });
  await expect(save).toHaveCount(0);
  await buyer.fill('  Ana Demo  ');
  const dismissal = page.waitForEvent('dialog').then(async (dialog) => {
    expect(dialog.message()).toContain('sin guardar');
    await dialog.dismiss();
  });
  await buyer.press('Escape');
  await dismissal;
  await expect(buyer).toHaveValue('  Ana Demo  ');
  await email.fill('SCANNER@BOLEXA.EXAMPLE.COM');
  await save.click();
  await expect(email).toBeFocused();
  await email.fill('ana@example.com');
  await save.click();
  await expect(main.getByText(/Cambios guardados/)).toBeInViewport({ ratio: 1 });
  await expect(main.getByText('Ana Demo', { exact: true })).toBeVisible();
  await page.reload();
  await expect(main).toContainText('ana@example.com');
  await expect(main.getByText(/Cambios guardados/)).toHaveCount(0);
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  await expect(buyer).toHaveValue('Ana Demo');
  await expect(email).toHaveValue('ana@example.com');
});

test('undoes preferences and applies the final selection in checkout', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name.endsWith('mobile'))
    await page.setViewportSize({ width: 320, height: 680 });
  const main = page.getByRole('main');
  const prefill = main.getByRole('switch', { name: 'Autocompletar mis datos' });
  const undo = main.getByRole('button', { name: 'Deshacer' });
  await prefill.uncheck();
  await undo.click();
  await expect(prefill).toBeChecked();
  await expect(prefill).toBeFocused();
  await prefill.uncheck();
  const payment = main.getByRole('link', { name: /Pago preferido/ });
  const selectTransfer = async () => {
    await payment.click();
    await main.getByRole('radio', { name: 'Transferencia bancaria' }).check();
    await main.getByRole('button', { name: 'Guardar preferencia' }).click();
    await expect(payment).toContainText('Transferencia bancaria');
    await expect(undo).toBeInViewport({ ratio: 1 });
  };
  await selectTransfer();
  await undo.click();
  await expect(payment).toContainText('Pago móvil');
  await expect(payment).toBeFocused();
  await expect(prefill).not.toBeChecked();
  await selectTransfer();
  await page.reload();
  await expect(payment).toContainText('Transferencia bancaria');
  await expect(undo).toHaveCount(0);
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  await expect(page.locator('[name=buyer-name]')).toHaveValue('');
  await expect(page.locator('input[name=payment]:checked')).toHaveValue('bank_transfer');
});
