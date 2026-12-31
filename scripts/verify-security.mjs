import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { staticServer } from './static-server.mjs';

function checkHeaders(headers) {
  const policy = headers['content-security-policy'];
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /script-src-attr 'none'/);
  assert.match(policy, /object-src 'none'/);
  assert.match(policy, /img-src 'self' data: https:\/\/images\.unsplash\.com;/);
  const scripts = policy.split('; ').find((rule) => rule.startsWith('script-src '));
  assert.match(scripts, /^script-src 'self'( 'sha256-[A-Za-z0-9+/=]+')+$/);
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.equal(headers['referrer-policy'], 'no-referrer');
  assert.match(headers['permissions-policy'], /camera=\(self\), microphone=\(\), geolocation=\(\)/);
}

// The prerenderer can change the shell. Check every published HTML file,
// including pages outside the interactive smoke test.
const root = 'dist/bolexa-web/browser';
const policy = readFileSync(join(root, '_headers'), 'utf8').match(
  /^\s*Content-Security-Policy: (.+)$/m,
)?.[1];
assert.ok(policy);
const pages = readdirSync(root, { recursive: true }).filter((path) => path.endsWith('.html'));
assert(pages.includes('app.html') && pages.includes('index.html'));
for (const file of pages) {
  const html = readFileSync(join(root, file), 'utf8').replace(/\r\n?/g, '\n');
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!body.trim() || /type=["']application\/(?:ld\+)?json["']/i.test(attrs)) continue;
    const digest = createHash('sha256').update(body).digest('base64');
    assert(policy.includes("'sha256-" + digest + "'"), 'Unexpected inline script in ' + file);
  }
}
console.log(pages.length + ' documentos HTML con todos sus scripts de inicio autorizados.');
const server = staticServer();
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chromium',
  args: ['--use-fake-device-for-media-stream'],
});
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  for (const mobile of [true, false]) {
    const context = await browser.newContext({
      baseURL,
      viewport: mobile ? { width: 360, height: 740 } : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
      permissions: ['camera'],
    });
    const page = await context.newPage();
    const failures = [];
    page.on('pageerror', (error) => failures.push(error.message));
    await page.exposeFunction('recordViolation', (directive) => failures.push(directive));
    await page.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (event) =>
        window.recordViolation(event.effectiveDirective),
      ),
    );
    const routes = [
      ['/', 'app-home'],
      ['/events', 'app-events-list'],
      ['/events/caracas-music-fest', 'app-sale-queue'],
      ['/events/final-de-temporada', 'app-event-detail'],
      ['/checkout/event-final-temporada?tt-final-general=1', 'app-checkout-actions'],
      ['/my-tickets/ticket-1001', 'app-offline-access'],
    ];
    for (const [path, selector] of routes) {
      const response = await page.goto(path);
      assert.equal(response.status(), 200);
      checkHeaders(response.headers());
      await expect(page.locator(selector).first()).toBeAttached();
    }
    await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
    await page
      .getByRole('button', { name: /Comprador/ })
      .first()
      .click();
    await page.getByRole('menuitemradio', { name: /Carlos Entrada/ }).click();
    await page.waitForURL('**/scan/events');
    const scanner = await page.goto('/scan/events/event-caracas-music-fest/scanner');
    checkHeaders(scanner.headers());
    await page.getByRole('button', { name: 'Abrir cámara' }).click();
    await expect(page.getByText('Centra el QR en el recuadro')).toBeVisible({ timeout: 12000 });
    await page.getByRole('button', { name: 'Cerrar cámara' }).click();
    assert.deepEqual(failures, []);
    console.log(
      (mobile ? 'Móvil' : 'Escritorio') +
        ' · Cabeceras, inicio, catálogo, evento, compra, QR y cámara simulada sin infracciones CSP.',
    );
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
