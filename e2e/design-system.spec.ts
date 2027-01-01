import { enterHome } from '../scripts/demo-account.mjs';
import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test('navigation and purchase controls reflow with 200% text', async ({ page }, testInfo) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
  if (testInfo.project.name.endsWith('mobile'))
    await page.setViewportSize({ width: 320, height: 680 });
  const checkPage = async (path: string) => {
    await page.goto(path);
    await page.addStyleTag({ content: 'html {font-size: 200% !important;}' });
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      path,
    ).toBeLessThanOrEqual(1);
  };
  await checkPage('/');
  await enterHome(page);
  const nav = page.locator('nav.nav-strip');
  expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(page.getByLabel('Ciudad')).toBeVisible();
  await checkPage('/profile');
  const profile = page.getByRole('button', { name: /Comprador/ });
  await expect(profile).toBeInViewport({ ratio: 1 });
  await profile.press('ArrowDown');
  await expect(page.getByRole('link', { name: 'Mi perfil', exact: true })).toBeFocused();
  const change = page.getByRole('link', { name: 'Cambiar de rol' });
  await change.focus();
  await expect(change).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(profile).toBeFocused();
  await checkPage('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  const pay = page.getByRole('button', { name: /Continuar al pago/ });
  await pay.scrollIntoViewIfNeeded();
  await expect(pay).toBeInViewport({ ratio: 1 });
  expect(
    await pay.evaluate(
      (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: /Usar referencia/ }).click();
  await expect(page.getByRole('button', { name: /Simular pago aprobado/ })).toBeEnabled();
});

test('shared fields expose invalid state, keyboard focus and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  const email = page.locator('input[name="buyer-email"]');
  await email.fill('incorrecto');
  await page.getByRole('button', { name: /Usar referencia/ }).click();
  const pay = page.getByRole('button', { name: /Completar mis datos/ });
  await expect(pay).toHaveCSS('transition-duration', '0s');
  await pay.press('Enter');
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveCSS('outline-style', 'solid');
  expect(
    await email.evaluate(
      (el) => getComputedStyle(el).outlineColor === getComputedStyle(el).borderColor,
    ),
  ).toBe(true);
});
