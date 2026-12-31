import { enterSale } from './enter-sale.mjs';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { once } from 'node:events';
import { JSDOM } from 'jsdom';
import { chromium } from '@playwright/test';
import { publicCatalog, renderPublicPage } from '../server/public-page.ts';
import { publicOrigin } from '../src/app/core/content/public-metadata.ts';
import { createPublicServer } from '../server/http.ts';

const root = 'dist/bolexa-web/browser';
const server = createPublicServer(root);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;
const events = publicCatalog();
const event = events.find((e) => e.path === '/events/caracas-music-fest');
assert.ok(event);
const privatePath = '/checkout/event-caracas-music-fest?tt-cmf-general=1';
function checkPage(html, path, detail) {
  assert.doesNotMatch(html, /@example\.com|BLX-CMF-|order-1001|user-andrea|private-parameter/);
  // jsdom has no layout engine. Chrome checks the actual styles below.
  const dom = new JSDOM(html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ''));
  try {
    const doc = dom.window.document;
    assert.match(doc.querySelector('meta[name="robots"]').content, /noindex/);
    assert.equal(doc.querySelectorAll('link[rel="canonical"]').length, 1);
    assert.equal(doc.querySelector('link[rel="canonical"]').href, publicOrigin + path);
    assert.equal(doc.querySelector('meta[property="og:url"]').content, publicOrigin + path);
    assert.equal(doc.querySelector('meta[property="og:title"]').content, doc.title);
    assert.ok(doc.querySelector('meta[name="description"]').content.length > 20);
    assert.equal(doc.querySelectorAll('main h1').length, 1);
    const schema = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
    assert.equal(schema.url, publicOrigin + path);
    assert.equal(schema['@type'], detail ? 'WebPage' : path === '/' ? 'WebSite' : 'CollectionPage');
    if (detail) assert.equal(schema.name, detail.title);
    if (detail) {
      assert.equal(doc.querySelector('h1').textContent, detail.title);
      assert.ok(doc.title.includes(detail.title));
      const body = doc.querySelector('main').textContent;
      assert.ok(body.includes(detail.description) && body.includes(detail.venue));
      assert.ok(doc.querySelector('time').dateTime);
      const image = new URL(doc.querySelector('meta[property="og:image"]').content);
      assert.equal(image.origin, publicOrigin);
      assert.ok(existsSync(join(root, image.pathname)));
    } else {
      const links = [...doc.querySelectorAll('main a')].map((a) => a.getAttribute('href'));
      assert.deepEqual(
        links,
        events.map((e) => e.path),
      );
    }
  } finally {
    dom.window.close();
  }
}
try {
  const pages = [{ path: '/' }, { path: '/events' }, ...events];
  const sitemap = new JSDOM(readFileSync(join(root, '../sitemap-preview.xml'), 'utf8'), {
    contentType: 'text/xml',
  });
  assert.deepEqual(
    [...sitemap.window.document.querySelectorAll('loc')].map((el) => el.textContent),
    pages.map(({ path }) => publicOrigin + path),
  );
  sitemap.window.close();
  assert.equal(existsSync(join(root, 'sitemap.xml')), false);
  for (const page of pages) {
    const detail = page.title ? page : null;
    checkPage(readFileSync(join(root, page.path, 'index.html'), 'utf8'), page.path, detail);
    const res = await fetch(base + page.path + '?id=private-parameter', {
      headers: { cookie: 'session=private-parameter', 'x-forwarded-host': 'private-parameter' },
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    checkPage(await res.text(), page.path, detail);
  }
  const neutral = readFileSync(join(root, 'app.html'), 'utf8');
  const sample = {
    ...event,
    title: 'Prueba <etiqueta> & "comillas"',
    description: 'Texto con <b>marcas</b> & datos',
  };
  const escaped = await renderPublicPage(neutral, sample.path, [sample]);
  checkPage(escaped, sample.path, sample);
  assert.ok(!escaped.includes('<etiqueta>'));
  const requests = await Promise.all(events.map((e) => fetch(base + e.path).then((r) => r.text())));
  for (const [i, html] of requests.entries()) {
    assert.ok(html.includes('<title>' + events[i].title + ' | Bolexa</title>'));
  }
  assert.doesNotMatch(
    neutral,
    /<app-public-page|rel="canonical"|property="og:|@example\.com|BLX-CMF-|order-1001/,
  );
  assert.match(neutral, /name="robots" content="noindex/);
  for (const path of [
    privatePath,
    '/checkout/id/confirmation/order-1001',
    '/profile',
    '/my-tickets',
    '/organizer/dashboard',
    '/scan/events',
    '/events/missing',
    '/unknown',
  ]) {
    const res = await fetch(base + path);
    assert.equal(res.status, path === '/unknown' || path === '/events/missing' ? 404 : 200);
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(await res.text(), neutral);
  }
  assert.equal((await fetch(base + event.path, { method: 'POST' })).status, 405);
  console.log(
    'El HTML estático y el SSR coinciden en ' +
      pages.length +
      ' rutas. Las rutas privadas conservan el HTML neutro.',
  );
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chromium' });
  try {
    for (const width of [360, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 840 },
        javaScriptEnabled: false,
      });
      page.setDefaultTimeout(5000);
      await page.goto(base + '/');
      await page.locator('header a[href="/events"]').click();
      await page.locator('main nav a[href="' + event.path + '"]').click();
      assert.equal(
        await page
          .locator('main h1')
          .innerText()
          .then((t) => t.toLowerCase()),
        event.title.toLowerCase(),
      );
      assert.ok(await page.getByText(event.venue).isVisible());
      assert.ok(await page.locator('.poster-art img').evaluate((img) => img.naturalWidth > 0));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.close();
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 840 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.exposeFunction('recordViolation', (directive) => errors.push(directive));
    await page.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (event) =>
        window.recordViolation(event.effectiveDirective),
      ),
    );
    page.setDefaultTimeout(7500);
    await page.goto(base + event.path + '?from=private-parameter');
    await enterSale(page);
    await page.locator('app-ticket-options').waitFor();
    assert.equal(await page.title(), event.title + ' | Bolexa');
    assert.equal(
      await page.locator('link[rel=canonical]').getAttribute('href'),
      publicOrigin + event.path,
    );
    await page.getByRole('button', { name: 'Agregar entrada General' }).click();
    await page.getByRole('link', { name: 'Continuar', exact: true }).click();
    await page.locator('app-checkout-actions').waitFor();
    assert.equal(await page.locator('[data-public]').count(), 0);
    await page.goBack();
    await page.locator('app-ticket-options').waitFor();
    assert.equal(
      await page.locator('meta[property="og:title"]').getAttribute('content'),
      await page.title(),
    );
    assert.equal(await page.locator('main h1').count(), 1);
    // Directory indexes can produce a trailing slash on static hosting.
    await page.goto(base + '/events/');
    await page.locator('app-event-card').first().waitFor();
    assert.equal(
      await page.locator('link[rel=canonical]').getAttribute('href'),
      publicOrigin + '/events',
    );
    await page.goto(base + event.path + '/');
    await page.locator('app-ticket-options').waitFor();
    assert.equal(await page.title(), event.title + ' | Bolexa');
    assert.deepEqual(errors, []);
    console.log(
      'Navegación sin JS en móvil y escritorio, transición a compra y regreso al evento verificados.',
    );
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}
