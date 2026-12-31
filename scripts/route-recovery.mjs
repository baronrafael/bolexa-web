import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Exercise the generated HTML, including the first frame before the full CSS arrives.
export async function verifyStartupPreviews(browser, localUrl) {
  const checkout = '/checkout/event-final-temporada?tt-final-general=1';
  const cases = [
    ['/', '.home-cover .poster-title', '.spotlight h1', 390],
    ['/events/caracas-music-fest', '.detail-start .poster-title', '.poster h1', 320],
    [checkout, '.purchase-start .page-title', 'app-checkout-page h1', 390],
    [checkout, '.purchase-start .page-title', 'app-checkout-page h1', 768],
  ];
  for (const [path, initial, interactive, width] of cases) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      isMobile: true,
      deviceScaleFactor: 2,
    });
    const { promise, resolve } = Promise.withResolvers();
    try {
      page.setDefaultTimeout(6000);
      await page.route('**/styles*.css', async (route) => {
        await promise;
        await route.continue();
      });
      await page.goto(localUrl(path), { waitUntil: 'commit' });
      const preview = page.locator('.startup ' + initial);
      await preview.waitFor();
      await page.waitForFunction(
        () => performance.getEntriesByName('first-contentful-paint').length > 0,
      );
      // document.fonts.ready may wait for the very stylesheet held by this test.
      // Require actual font faces from the preview and bound the wait.
      await page.waitForFunction(
        (family) =>
          Array.from(document.fonts).some(
            (face) => face.family === family && face.status === 'loaded',
          ),
        path === checkout ? 'Outfit' : 'Anton',
      );
      const title = await preview.textContent();
      const before = await preview.boundingBox();
      assert.ok(title && before, path);
      assert.equal(await page.locator('app-root main').count(), 0);
      const hasPoster = path !== checkout;
      assert.equal(
        await page.locator('link[rel="preload"][as="image"]').count(),
        hasPoster ? 1 : 0,
      );
      const src =
        hasPoster &&
        (await page.locator('.startup img:visible').evaluate(async (img) => {
          await img.decode();
          return img.currentSrc;
        }));
      // The preview must not disappear for a frame of Angular placeholders.
      await page.evaluate(() => {
        function checkFrame() {
          if (document.querySelector('.startup')?.clientHeight) requestAnimationFrame(checkFrame);
          else window.firstPageReady = !!document.querySelector('app-root main[aria-busy="false"]');
        }
        checkFrame();
      });
      resolve();
      const heading = page.locator(interactive);
      await heading.waitFor();
      await page.waitForFunction(() => window.firstPageReady !== undefined);
      assert.ok(
        await page.evaluate(() => window.firstPageReady),
        'Se interrumpió la vista inicial de ' + path,
      );
      assert.equal(await heading.textContent(), title);
      if (hasPoster) {
        const image = page.locator('app-root .poster-art > img').first();
        assert.equal(await image.evaluate((img) => img.currentSrc), src);
      }
      const after = await heading.boundingBox();
      for (const key of ['x', 'y', 'width', 'height'])
        assert.ok(Math.abs(after[key] - before[key]) < 1, path + ' · ' + width + 'px · ' + key);
    } finally {
      resolve();
      await page.close();
    }
  }
  console.log('Portada, evento y compra comprobados antes y después de cargar los estilos.');

  // Inspect only the static preview. The app may legitimately select a different
  // cover or redirect the visitor once it has read the stored account.
  const event = '/events/caracas-music-fest';
  for (const [path, init] of [
    [event, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } })],
    [event, () => localStorage.setItem('bolexa.mock-db.v1', '{}')],
    ['/events/unknown'],
    ['/events?city=Caracas'],
    [checkout, () => localStorage.setItem('bolexa.current-user-id.v1', 'user-carlos-entrada')],
    ['/checkout/event-caracas-music-fest/confirmation/order-1001'],
  ]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    try {
      if (init) await page.addInitScript(init);
      await page.route('**/main*.js', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: '' }),
      );
      await page.goto(localUrl(path));
      assert.equal(await page.locator('.startup').isVisible(), true, path);
      assert.equal(
        await page
          .locator('link[data-first-cover], .startup img:visible, .purchase-start:visible')
          .count(),
        0,
        path,
      );
    } finally {
      await page.close();
    }
  }
  console.log(
    'Se omiten las vistas previas con datos guardados, ahorro de datos o rutas no elegibles.',
  );
}

// A normal checkout needs neither the empty nor the error view. If their
// module fails for a missing event, reloading must keep the original URL.
async function verifyCheckoutFallback(browser, outputs, localUrl) {
  const states = Object.keys(outputs).find(
    (file) => outputs[file].inputs['src/app/shared/ui/empty-state/empty-state.ts'],
  );
  assert.ok(states);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  try {
    page.setDefaultTimeout(6000);
    const pattern = '**/' + states;
    let requested = false;
    await page.route(pattern, (route) => {
      requested = true;
      return route.abort();
    });
    await page.goto(localUrl('/checkout/event-final-temporada?tt-final-general=2'));
    await page.locator('app-checkout-actions button').first().waitFor();
    assert.equal(requested, false, 'Se cargaron los estados de error al comprar');
    const missing = localUrl('/checkout/event-inexistente?tt-cmf-general=2#selection');
    await page.goto(missing);
    const retry = page.getByRole('button', { name: 'Reintentar', exact: true });
    await retry.waitFor();
    assert.ok(requested);
    await page.unroute(pattern);
    await retry.click();
    await page.locator('app-empty-state h1').waitFor();
    assert.equal(page.url(), missing);
    assert.equal(await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1')), null);
  } finally {
    await page.close();
  }
}

// Block the real, hashed module in a cold browser. A dev-server mock cannot catch
// the router replacing the original URL when initial navigation fails.
export async function verifyRouteRecovery(browser, root, localUrl) {
  const { outputs } = JSON.parse(readFileSync(join(root, '..', 'browser-stats.json'), 'utf8'));
  const checkout = '/checkout/event-caracas-music-fest';
  const profile = '/profile';
  const cases = [
    ['styles', profile],
    ['main', profile],
    ['profile/profile', profile],
    ['checkout-page/checkout-page', '/checkout/event-final-temporada?tt-final-general=1#selection'],
    ['sale-queue/sale-queue', '/events/caracas-music-fest'],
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
      moduleName === 'styles'
        ? outputs[key].entryPoint === 'angular:styles/global:styles'
        : outputs[key].entryPoint?.endsWith('/' + moduleName + '.ts'),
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
  await verifyCheckoutFallback(browser, outputs, localUrl);
  console.log('Recuperación de rutas comprobada en ' + (cases.length + 1) + ' escenarios.');
}
