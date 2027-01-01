import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { staticServer } from './static-server.mjs';
import { verifyStartupPreviews } from './route-recovery.mjs';

const server = staticServer('dist/bolexa-public/browser');
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const baseURL = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chromium' });
try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ baseURL, viewport: { width, height: 844 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // A pre-existing local demo, including a staff session, must not grant access.
    await page.addInitScript(() => {
      sessionStorage.setItem('bolexa.current-user-id.v1', 'user-producciones-avila');
      localStorage.setItem('bolexa.mock-db.v1', 'invalid fixture');
    });
    for (const [path, view] of [
      ['/', 'app-home'],
      ['/events', 'app-events-list'],
      ['/events/caracas-music-fest', 'app-event-detail'],
      ['/demo', 'app-not-found'],
      ['/sell', 'app-sell'],
      ['/organizer/dashboard', 'app-access-denied'],
      ['/scan/events', 'app-access-denied'],
      ['/my-tickets', 'app-access-denied'],
      ['/checkout/event-final-temporada?tt-final-general=1', 'app-access-denied'],
    ]) {
      await page.goto(path);
      await expect(page.locator(view)).toBeVisible();
      await expect(
        page.locator(
          'app-demo-entry,app-demo-controls,a[href="/demo"],app-account-menu button,app-sale-queue,app-checkout-page',
        ),
      ).toHaveCount(0);
      await expect(page.locator('body')).not.toContainText(
        /Reiniciar demo|cambia al perfil|cambia de rol|inicia sesión/i,
      );
      await expect(page.locator('html')).not.toHaveAttribute('data-demo-entry');
      assert.equal(
        await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1')),
        'invalid fixture',
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  await verifyStartupPreviews(browser, (path) => baseURL + path, true);
  console.log('Vista pública sin selector ni permisos de la demo en móvil y escritorio.');
} finally {
  await browser.close();
  server.close();
}
