import { test, expect } from '@playwright/test';

import { enterHome } from '../scripts/demo-account.mjs';
const views = [
  ['roles', '/', 'app-demo-entry'],
  ['buyers', '/', '#buyers'],
  ['home', '/', '.spotlight h1'],
  ['explore', '/events', 'app-event-card'],
  ['queue', '/events/caracas-music-fest', '.gate[data-phase="welcome"]'],
  ['event', '/events/final-de-temporada', 'app-ticket-options'],
  ['payment', '/checkout/event-final-temporada?tt-final-general=2', 'app-checkout-actions'],
  ['wallet', '/my-tickets', 'a[href*="ticket-1001"]'],
  ['transfer', '/my-tickets/ticket-1001', 'app-ticket-transfer button'],
  ['profile', '/profile', 'a[href="/profile/edit"]'],
] as const;

for (const [name, path, ready] of views) {
  test(name, async ({ page, isMobile }) => {
    // The catalogue rolls its dates forward each week. Freeze only the clock, not timers.
    await page.clock.setFixedTime(new Date('2026-12-31T18:00:00Z'));
    await page.goto(path);
    if (name === 'home') {
      await enterHome(page);
      await expect(page.locator('app-event-collections')).toBeVisible();
    }
    if (name === 'buyers') await page.locator('.pick').first().click();
    await expect(page.locator(ready).first()).toBeVisible();
    if (name === 'payment') {
      await page.getByRole('textbox', { name: 'Referencia de pago' }).fill('PM-147136');
      await page.locator('app-checkout-actions button').focus();
      // Keep the visible payment panel stable across different input focus scroll offsets.
      await page.evaluate(async (mobile) => {
        await document.fonts.ready;
        const panel = document.querySelector('#checkout-payment')!;
        const top = mobile ? scrollY + panel.getBoundingClientRect().top - 18 : 0;
        window.scrollTo({ top, behavior: 'instant' });
      }, isMobile);
    }
    if (name === 'wallet' || name === 'transfer') {
      await expect(
        page.getByText('Acceso sin conexión listo', { exact: true }).first(),
      ).toBeVisible({ timeout: 25000 });
    }
    if (name === 'transfer') {
      await page.getByRole('button', { name: 'Transferir entrada' }).click();
      await expect(page.getByRole('dialog', { name: 'Invitación gratuita' })).toBeVisible();
    }
    await page.evaluate(async () => {
      await document.fonts.ready;
      const visible = Array.from(document.images).filter((img) => {
        const box = img.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.top < innerHeight &&
          box.bottom > 0 &&
          box.left < innerWidth &&
          box.right > 0
        );
      });
      await Promise.all(visible.map((img) => img.decode()));
    });
    await expect(page).toHaveScreenshot(name + '.png');
  });
}
