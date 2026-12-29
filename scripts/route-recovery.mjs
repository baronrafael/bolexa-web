import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The HTML preview is generated after the production build, outside the dev server.
export async function verifyHomePreview(browser, localUrl) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const { promise, resolve } = Promise.withResolvers();
  try {
    await page.route('**/main*.js', async (route) => {
      await promise;
      await route.continue();
    });
    await page.goto(localUrl('/'), { waitUntil: 'commit' });
    const preview = page.locator('.startup .poster-title');
    await preview.waitFor({ timeout: 5000 });
    const src = await page.locator('.startup .poster-art img').evaluate(async (img) => {
      await Promise.all([img.decode(), document.fonts.ready]);
      return img.currentSrc;
    });
    const title = await preview.textContent();
    const before = await preview.boundingBox();
    assert.equal(await page.locator('link[rel="preload"][as="image"]').count(), 1);
    resolve();
    const heading = page.locator('.spotlight h1');
    await heading.waitFor({ timeout: 5000 });
    assert.equal(await heading.textContent(), title);
    assert.equal(await page.locator('.spotlight .cover').evaluate((img) => img.currentSrc), src);
    const after = await heading.boundingBox();
    for (const key of ['x', 'y', 'width', 'height'])
      assert.ok(Math.abs(after[key] - before[key]) < 1, 'El título cambió de posición o tamaño');
    console.log('Portada inicial comprobada antes de cargar la aplicación.');
  } finally {
    resolve();
    await page.close();
  }
}

// Block the real, hashed module in a cold browser. A dev-server mock cannot catch
// the router replacing the original URL when initial navigation fails.
export async function verifyRouteRecovery(browser, root, localUrl) {
  const { outputs } = JSON.parse(readFileSync(join(root, '..', 'stats.json'), 'utf8'));
  const checkout = '/checkout/event-caracas-music-fest';
  const profile = '/profile';
  const cases = [
    ['main', profile],
    ['profile/profile', profile],
    ['checkout-page/checkout-page', checkout + '?tt-cmf-general=1#selection'],
    ['confirmation/confirmation', checkout + '/confirmation/order-1001'],
    [
      'orders/orders',
      '/organizer/events/event-caracas-music-fest/orders',
      'user-producciones-avila',
    ],
    [
      'scanner-page/scanner-page',
      '/scan/events/event-caracas-music-fest/scanner',
      'user-carlos-entrada',
    ],
    ['profile/profile-editor', '/profile/edit', 'user-andrea', profile],
  ];
  for (const [moduleName, path, user = 'user-andrea', from] of cases) {
    const file = Object.keys(outputs).find((key) =>
      outputs[key].entryPoint?.endsWith('/' + moduleName + '.ts'),
    );
    assert.ok(file, moduleName);
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    try {
      page.setDefaultTimeout(6000);
      await page.addInitScript((id) => localStorage.setItem('bolexa.current-user-id.v1', id), user);
      const pattern = '**/' + file;
      let loads = 0;
      page.on('request', (request) => {
        if (request.isNavigationRequest()) loads++;
      });
      await page.route(pattern, (route) => route.abort());
      await page.goto(localUrl(from ?? path));
      if (from) await page.locator('a[href="' + path + '"]').click();
      const retry = page.getByRole('button', { name: 'Reintentar', exact: true });
      await retry.waitFor();
      assert.equal(page.url(), localUrl(from ?? path));
      assert.equal(loads, 1);
      assert.equal(
        await page.locator('#load-title').evaluate((e) => document.activeElement === e),
        true,
      );
      await page.unroute(pattern);
      await retry.click();
      await page.locator('app-root main h1').first().waitFor();
      assert.equal(page.url(), localUrl(path));
      assert.equal(await page.locator('#load-title').count(), 0);
      if (path.includes('?')) await page.locator('app-checkout-actions').first().waitFor();
      if (path.includes('order-1001'))
        await page.getByText('Tus entradas están listas').first().waitFor();
      assert.equal(
        await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1')),
        null,
        'Unexpected demo write on ' + path,
      );
    } finally {
      await page.close();
    }
  }
  console.log('Recuperación de rutas comprobada en ' + cases.length + ' escenarios.');
}
