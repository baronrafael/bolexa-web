import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Exercise the generated HTML, including the first frame before the full CSS arrives.
export async function verifyStartupPreviews(browser, localUrl, publicHome = false) {
  const checkout = '/checkout/event-final-temporada?tt-final-general=1';
  const cases = publicHome
    ? [320, 390, 848, 1120, 1366].map((width) => [
        '/',
        '.home-cover .poster-title',
        '.spotlight h1',
        width,
        'Anton',
      ])
    : [
        ...[320, 390, 768, 1024, 1440].map((width) => [
          '/events/caracas-music-fest',
          '.detail-start .poster-title',
          '.poster h1',
          width,
          'Anton',
        ]),
        ...[320, 390, 768, 1024, 1280, 1440].map((width) => [
          '/events/final-de-temporada',
          '.detail-start .poster-title',
          'app-simple-admission h1',
          width,
          'Anton',
        ]),
        ...[320, 360, 390, 1024, 1440].map((width) => [
          '/events/noches-de-stand-up',
          '.detail-start .poster-title',
          'app-zone-banner h1',
          width,
          'Onest',
        ]),
        [
          '/events/tech-summit-venezuela',
          '.detail-start .poster-title',
          '.poster h1',
          390,
          'Onest',
        ],
        [checkout, '.purchase-start .page-title', 'app-checkout-page h1', 390, 'Onest'],
        [checkout, '.purchase-start .page-title', 'app-checkout-page h1', 768, 'Onest'],
      ];
  for (const [path, initial, interactive, width, font] of cases) {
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
        font,
      );
      assert.ok(
        (await preview.evaluate((el) => getComputedStyle(el).fontFamily)).startsWith(font),
        path,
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
      // A decorative date stamp sits inside the numbered event's h1.
      const liveTitle = await heading.evaluate((el) => {
        const copy = el.cloneNode(true);
        copy.querySelectorAll('[aria-hidden=true]').forEach((n) => n.remove());
        return copy.textContent.trim().replace(/\s+/g, ' ');
      });
      assert.equal(liveTitle, title);
      if (hasPoster) {
        const image = page.locator('app-root :is(.poster-art,app-zone-banner) > img').first();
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
  if (publicHome) {
    console.log(
      'Portada pública comprobada antes y después de cargar los estilos en cinco anchos.',
    );
    return;
  }
  console.log('Evento y compra comprobados antes y después de cargar los estilos.');

  // Inspect only the static preview. The app may legitimately select a different
  // cover or redirect the visitor once it has read the stored account.
  const event = '/events/caracas-music-fest';
  for (const [path, init] of [
    [event, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } })],
    [event, () => localStorage.setItem('bolexa.mock-db.v1', '{}')],
    ['/events/unknown'],
    ['/events?city=Caracas'],
    [checkout, () => sessionStorage.setItem('bolexa.current-user-id.v1', 'user-carlos-entrada')],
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

async function verifyIntentPreloads(browser, outputs, localUrl) {
  const home = Object.keys(outputs).find((key) =>
    outputs[key].entryPoint?.endsWith('/home/home.ts'),
  );
  assert.ok(home);
  const entry = Object.keys(outputs).find((key) =>
    outputs[key].entryPoint?.endsWith('/confirmation/confirmation.ts'),
  );
  assert.ok(entry);
  for (const connection of [
    { saveData: false, effectiveType: '4g' },
    { saveData: true, effectiveType: '4g' },
    { saveData: false, effectiveType: '2g' },
  ]) {
    const page = await browser.newPage();
    try {
      page.setDefaultTimeout(8000);
      await page.addInitScript(
        (value) => Object.defineProperty(navigator, 'connection', { value }),
        connection,
      );
      const enabled = !connection.saveData && connection.effectiveType === '4g';
      const homeUrl = localUrl('/' + home);
      let homeRequests = 0;
      await page.goto(localUrl('/'));
      const buyerOption = page.getByRole('button', { name: /Comprador/ });
      await buyerOption.waitFor();
      assert.equal(
        await page.evaluate((url) => performance.getEntriesByName(url).length, homeUrl),
        0,
        'Precarga de la cartelera antes de elegir comprador',
      );
      page.on('request', (req) => {
        if (req.url() === homeUrl) homeRequests++;
      });
      const prepared = enabled ? page.waitForResponse(homeUrl) : null;
      await buyerOption.click();
      await page.locator('#buyers').waitFor();
      if (prepared) await prepared;
      assert.equal(homeRequests, enabled ? 1 : 0, JSON.stringify(connection));
      await page.getByRole('button', { name: /Lucía/ }).click();
      await page.locator('.spotlight h1').waitFor();
      assert.equal(homeRequests, 1, 'Descarga duplicada de la cartelera');

      const receipt = localUrl('/' + entry);
      let requests = 0;
      page.on('request', (request) => {
        if (request.url() === receipt) requests++;
      });
      await page.goto(localUrl('/checkout/event-final-temporada?tt-final-general=1'));
      const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
      await reference.fill('PM-341191');
      assert.equal(requests, 0, 'Precarga del recibo antes de enviar el pago');
      if (enabled) {
        await page.getByRole('button', { name: 'Simular pago rechazado' }).click();
        await page
          .getByRole('alert')
          .filter({ hasText: /Pago rechazado.*Revisa la referencia/ })
          .first()
          .waitFor();
        assert.equal(requests, 0, 'Precarga de un recibo al rechazar un pago');
        await reference.fill('PM-341192');
      }
      // Hold inventory to distinguish module preloading from actual confirmation.
      const lock = 'bolexa-demo-inventory';
      const release = await page.evaluateHandle(
        (name) =>
          new Promise((resolve) => {
            void navigator.locks.request(name, () => new Promise(resolve));
          }),
        lock,
      );
      try {
        await page.getByRole('button', { name: /Simular pago aprobado/ }).click();
        await page.waitForFunction(
          async (name) =>
            (await navigator.locks.query()).pending?.some((request) => request.name === name),
          lock,
        );
        assert.equal(requests, enabled ? 1 : 0, JSON.stringify(connection));
        assert.equal(await page.locator('app-confirmation').count(), 0);
      } finally {
        await release.evaluate((unlock) => unlock());
      }
      await page
        .getByRole('link', { name: /Ver entrada QR/ })
        .first()
        .waitFor();
      assert.equal(requests, 1, 'Descarga duplicada del recibo');
    } finally {
      await page.close();
    }
  }
  console.log('Cartelera y recibo comprobados con conexión normal, ahorro de datos y 2G.');
}

// Block the real, hashed module in a cold browser. A dev-server mock cannot catch
// the router replacing the original URL when initial navigation fails.
export async function verifyRouteRecovery(browser, root, localUrl) {
  const { outputs } = JSON.parse(readFileSync(join(root, '..', 'browser-stats.json'), 'utf8'));
  const checkout = '/checkout/event-caracas-music-fest';
  const profile = '/profile';
  const cases = [
    ['demo-entry/demo-entry', '/'],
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
      await page.addInitScript(
        (id) => sessionStorage.setItem('bolexa.current-user-id.v1', id),
        user,
      );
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
  await verifyIntentPreloads(browser, outputs, localUrl);
  console.log('Recuperación de rutas comprobada en ' + (cases.length + 1) + ' escenarios.');
}
