import { chooseAccount } from './demo-account.mjs';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { staticServer } from './static-server.mjs';

const server = staticServer();
let disconnected = false;
// Stop responses from the origin as well as disabling the page's network.
// A service worker can otherwise still reach localhost in some browser configurations.
server.prependListener('request', (req) => {
  if (disconnected) req.socket.destroy();
});
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chromium' });
const wallet = '/my-tickets';
const pass = '/my-tickets/ticket-1001';
const qr = (p) => p.getByAltText('Código QR de tu entrada');
const ready = (p) => p.getByText('Acceso sin conexión listo', { exact: true });
const button = (p, name) => p.getByRole('button', { name, exact: true });
const account = async (p, name) => {
  await chooseAccount(p, name);
};
const inspect = async (p) => {
  const urls = await p.evaluate(async () => {
    const keys = (await caches.keys()).filter((k) => k.startsWith('bolexa-wallet-'));
    const files = await Promise.all(
      keys.map(async (k) =>
        (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname),
      ),
    );
    return files.flat();
  });
  assert(urls.some((url) => url.startsWith('/main-')));
  assert(
    urls.every((url) =>
      /^\/(?:[\w-]+\.(?:js|css)|event-cover\.svg|fonts\/[\w-]+\.woff2)$/.test(url),
    ),
    'Only static dependencies belong in the offline cache',
  );
};
async function verify(baseURL, mobile) {
  const context = await browser.newContext({
    baseURL,
    viewport: mobile ? { width: 360, height: 740 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'es-VE',
  });
  context.setDefaultTimeout(12500);
  const connection = async (enabled) => {
    disconnected = !enabled;
    await context.setOffline(!enabled);
  };
  const open = async (path) => {
    const p = await context.newPage();
    const response = await p.goto(path);
    if (disconnected) {
      assert(response.fromServiceWorker(), 'Offline navigation should use the wallet worker');
      const headers = response.headers();
      assert.equal(headers['cache-control'], 'no-store');
      assert.equal(headers['x-content-type-options'], 'nosniff');
      assert.equal(headers['x-frame-options'], 'DENY');
      assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
    }
    return p;
  };
  try {
    let p = await open('/checkout/event-final-temporada?tt-final-general=1');
    await p.getByRole('button', { name: /Usar referencia/ }).click();
    await p.getByRole('button', { name: /Simular pago aprobado/ }).click();
    await expect(p.getByRole('heading', { name: 'Tu entrada está lista' })).toBeVisible();
    await expect(ready(p)).toBeVisible({ timeout: 18000 });
    const ticket = p.locator('a[href^="/my-tickets/"]').first();
    const path = await ticket.getAttribute('href');
    assert(path?.startsWith('/my-tickets/'));
    await connection(false);
    await ticket.click();
    await expect(qr(p)).toBeVisible();
    const bought = await qr(p).getAttribute('src');
    await p.close();
    p = await open(path);
    await expect(qr(p)).toHaveAttribute('src', bought);
    await expect(p.getByText('Puedes mostrar tu QR')).toBeVisible();
    await expect(p.locator('a[href="/events"]')).toHaveCount(0);
    await expect(p.getByRole('link', { name: 'Bolexa · Mis entradas' })).toHaveAttribute(
      'href',
      wallet,
    );
    await connection(true);
    await expect(button(p, 'Transferir entrada')).toBeVisible();
    // Exercise the repair path if the browser evicted an asset.
    await p.evaluate(async () => {
      const name = (await caches.keys()).find((k) => k.startsWith('bolexa-wallet-'));
      const cache = await caches.open(name);
      if (!(await cache.delete('/event-cover.svg'))) throw new Error('Expected the fallback cover');
    });
    await p.close();
    p = await open(wallet);
    await expect(ready(p)).toBeVisible({ timeout: 18000 });
    await inspect(p);
    assert(
      await p.evaluate(async () => !!(await caches.match('/event-cover.svg'))),
      'Wallet should repair its missing assets',
    );
    await p.close();
    await connection(false);
    p = await open(wallet);
    await expect(
      p.locator('app-event-summary').filter({ hasText: 'Caracas Music Fest' }),
    ).toContainText('Terraza CCCT');
    await p.locator('a[href*="ticket-1001"]').first().click();
    await expect(qr(p)).toBeVisible();
    await expect(p.getByText('Puedes mostrar tu QR')).toBeVisible();
    await expect
      .poll(() => p.locator('app-event-summary img').evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(p.locator('app-event-summary')).toContainText('Terraza CCCT');
    await expect(p.locator('#load-title')).toHaveCount(0);
    const first = await qr(p).getAttribute('src');
    await button(p, 'Ampliar QR').click();
    const dialog = p.getByRole('dialog');
    const word = dialog.locator('.brand-word');
    await expect(word).toHaveText('Bolexa');
    await expect(word).toHaveCSS('background-image', /^url\("data:image\/svg\+xml/);
    await dialog.getByRole('link', { name: 'Entrada siguiente' }).click();
    await expect(dialog).toContainText('2 de 2');
    await expect(qr(p)).not.toHaveAttribute('src', first);
    await p.close();
    p = await open(pass);
    await expect(qr(p)).toHaveAttribute('src', first);
    await p.reload();
    await expect(qr(p)).toHaveAttribute('src', first);
    await expect(button(p, 'Transferir entrada')).toHaveCount(0);
    await connection(true);
    await button(p, 'Transferir entrada').click();
    await p.getByRole('radio', { name: /Lucía Rojas/ }).check();
    await button(p, 'Crear invitación').click();
    await expect(p.getByText('Invitación pendiente', { exact: true })).toBeVisible();
    await account(p, /Lucía/);
    await button(p, 'Aceptar entrada').click();
    await p.getByRole('link', { name: /Ver mi entrada/ }).click();
    await expect(qr(p)).toBeVisible();
    const next = await qr(p).getAttribute('src');
    assert.notEqual(first, next);
    await expect(ready(p)).toBeVisible();
    await connection(false);
    await p.reload();
    await expect(qr(p)).toHaveAttribute('src', next);
    await connection(true);
    await p.getByText('Ver código manual').click();
    const code = await p.locator('details p.select-all').innerText();
    await account(p, /Andrea/);
    await connection(false);
    const denied = await open(pass);
    await expect(denied.locator('app-empty-state')).toBeVisible();
    await expect(qr(denied)).toHaveCount(0);
    await connection(true);
    await account(p, /Carlos Entrada/);
    await p.waitForURL('**/scan/events');
    await p.goto('/scan/events/event-caracas-music-fest/scanner');
    await p.getByPlaceholder('Ej. BLX-CMF-001-A1').fill(code);
    await button(p, 'Validar código').click();
    await button(p, 'Confirmar ingreso').click();
    await expect(p.getByText('Ingreso registrado', { exact: true }).first()).toBeVisible();
    await account(p, /Lucía/);
    await connection(false);
    // Stay in Lucía's tab. A new tab has its own account.
    const offlinePass = await p.goto(pass);
    assert(offlinePass.fromServiceWorker());
    await expect(p.getByText('Usada', { exact: true }).first()).toBeVisible();
    await expect(qr(p)).toHaveCount(0);
    await inspect(p);
    console.log(
      (mobile ? 'Móvil' : 'Escritorio') +
        ' · Compra, QR, recuperación de archivos, recarga, dos entradas, transferencia y pase usado comprobados sin red.',
    );
  } finally {
    disconnected = false;
    await context.close();
  }
}

async function unavailable(baseURL) {
  for (const mode of ['storage', 'key', 'worker']) {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 360, height: 740 },
      locale: 'es-VE',
    });
    try {
      // Preserve in-memory navigation when durable storage or workers are unavailable.
      await context.addInitScript((mode) => {
        if (mode === 'storage')
          Storage.prototype.setItem = function () {
            throw new DOMException('Quota', 'QuotaExceededError');
          };
        else if (mode === 'key') Object.defineProperty(window, 'indexedDB', { value: undefined });
        else
          Object.defineProperty(navigator.serviceWorker, 'register', {
            value: async () => {
              throw new DOMException('Blocked', 'SecurityError');
            },
          });
      }, mode);
      const p = await context.newPage();
      await p.goto(wallet);
      const status = p.locator('app-offline-access');
      await expect(status).toContainText(
        mode !== 'worker' ? 'Acceso solo en esta pestaña' : 'No se pudo preparar',
      );
      await expect(ready(p)).toHaveCount(0);
      await context.setOffline(true);
      await p.locator('a[href*="ticket-1001"]').first().click();
      await expect(qr(p)).toBeVisible();
      await expect(ready(p)).toHaveCount(0);
    } finally {
      await context.close();
    }
  }
  console.log(
    'Sin almacenamiento o sin permiso para el visor, el QR sigue disponible en la pestaña abierta.',
  );
}

try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  await verify(url, true);
  await verify(url, false);
  await unavailable(url);
} finally {
  await browser.close();
  server.close();
}
