import { waitForTurn } from './enter-sale.mjs';
import { join } from 'node:path';
import { staticServer } from './static-server.mjs';
import { chromium } from '@playwright/test';
import qrcode from 'qrcode-generator';
import { verifyStartupPreviews, verifyRouteRecovery } from './route-recovery.mjs';

// Use a fixed image for repeatable CPU comparisons or measure the original event photos.
const args = process.argv.slice(2);
const realImages = args.includes('--real-images');
const check = args.includes('--check');
const photoLimits = { Demo: 100, Explorar: 100, Evento: 60, Fila: 60, Compra: 20 };
const root = args.find((arg) => !arg.startsWith('--')) ?? 'dist/bolexa-web/browser';
const scannerPath = '/scan/events/event-caracas-music-fest/scanner';
const scannerUser = 'user-carlos-entrada';
const fixtures = [
  ['Demo', '/', 'app-demo-entry h1'],
  ['Explorar', '/events', 'app-event-card'],
  ['Fila', '/events/caracas-music-fest', 'app-sale-queue .gate'],
  ['Evento', '/events/final-de-temporada', 'app-ticket-options'],
  ['Compra', '/checkout/event-final-temporada?tt-final-general=1', 'app-checkout-actions'],
];
if (args.includes('--operations')) {
  const organizer = 'user-producciones-avila';
  const event = '/organizer/events/event-caracas-music-fest';
  fixtures.push(
    ['Ventas', '/organizer/dashboard', '.metrics', organizer],
    ['Resumen', event, 'app-organizer-event-detail app-event-summary', organizer],
    ['Editor', event + '/edit', 'app-event-form form', organizer, false],
    ['Entradas', event + '/ticket-types', 'app-ticket-types .tier', organizer, false],
    ['Órdenes', event + '/orders', 'app-organizer-order-list-item', organizer, false],
    ['Asistentes', event + '/attendees', 'app-organizer-attendee-list-item', organizer, false],
    ['Reportes', event + '/reports', 'app-bar-chart', organizer, false],
    ['Acceso', '/scan/events', 'app-admission-progress', scannerUser],
    ['Escáner', scannerPath, 'app-qr-reader button', scannerUser, false],
  );
}
const server = staticServer(root);

const localUrl = (path) => 'http://127.0.0.1:' + server.address().port + path;
async function mobilePage(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: 'es-VE',
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 80,
    downloadThroughput: 500000,
    uploadThroughput: 125000,
  });
  if (!realImages) {
    await page.route(/\/covers\/[^/]+\.avif$|^https:\/\/images\.unsplash\.com\//, (route) =>
      route.fulfill({ path: join(root, 'event-cover.svg') }),
    );
  }
  return page;
}

async function useAccount(page, userId) {
  await page.addInitScript((id) => sessionStorage.setItem('bolexa.current-user-id.v1', id), userId);
}

async function measure(browser, path, selector, userId, expectCover = true) {
  const page = await mobilePage(browser);
  try {
    if (userId) await useAccount(page, userId);
    const photos = [];
    if (realImages) {
      page.on('response', (response) => {
        if (
          response.url().startsWith('https://images.unsplash.com/') ||
          new URL(response.url()).pathname.startsWith('/covers/')
        )
          photos.push(response);
      });
    }
    await page.addInitScript((selector) => {
      const stats = (window.metrics = { lcp: 0, shift: 0, ready: 0 });
      // A cover in the startup preview can be the LCP before the actual page is usable.
      const content = new MutationObserver(() => {
        if (!document.querySelector(selector)) return;
        content.disconnect();
        requestAnimationFrame(() => (stats.ready = performance.now()));
      });
      content.observe(document, { childList: true, subtree: true });
      new PerformanceObserver((entries) => {
        stats.lcp = entries.getEntries().at(-1).startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          if (!entry.hadRecentInput) stats.shift += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    }, selector);
    await page.goto(localUrl(path), { waitUntil: 'commit' });
    await page.locator(selector).first().waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(
      () => window.metrics.lcp > 0 && window.metrics.ready > 0,
      undefined,
      { timeout: 5000 },
    );
    const metrics = await page.evaluate(() => {
      const files = performance
        .getEntriesByType('resource')
        .filter((r) => /\.(js|css)$/.test(r.name));
      const navigation = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0].startTime;
      return {
        'HTML (kB gzip)': +(navigation.encodedBodySize / 1000).toFixed(1),
        'TTFB (ms)': Math.round(navigation.responseStart),
        'FCP (ms)': Math.round(fcp),
        'FCP − TTFB (ms)': Math.round(fcp - navigation.responseStart),
        'LCP (ms)': Math.round(window.metrics.lcp),
        'Vista (ms)': Math.round(window.metrics.ready),
        'Vista − TTFB (ms)': Math.round(window.metrics.ready - navigation.responseStart),
        Desplazamiento: +window.metrics.shift.toFixed(3),
        'JS + CSS (kB gzip)': +(files.reduce((n, f) => n + f.encodedBodySize, 0) / 1000).toFixed(1),
        'Peticiones JS + CSS': files.length,
      };
    });
    if (realImages && expectCover) {
      const first = page.locator('main img').first();
      await first.evaluate((img) => img.decode());
      if (
        !photos.length ||
        photos.some((photo) => !photo.ok()) ||
        !(await first.evaluate(
          (img) =>
            img.currentSrc.startsWith('https://images.unsplash.com/') ||
            new URL(img.currentSrc).pathname.startsWith('/covers/'),
        ))
      ) {
        throw new Error('No se pudo medir la portada original de ' + path);
      }
      const sizes = await Promise.all(photos.map((photo) => photo.request().sizes()));
      metrics['Fotos'] = sizes.length;
      metrics['Fotos (kB)'] = +(sizes.reduce((n, s) => n + s.responseBodySize, 0) / 1000).toFixed(
        1,
      );
    }
    return metrics;
  } finally {
    await page.close();
  }
}

async function journey(browser) {
  const page = await mobilePage(browser);
  try {
    await page.goto(localUrl('/'), { waitUntil: 'networkidle' });
    // Advancing the queue with Playwright also replaces performance.now and
    // requestAnimationFrame. Measure all transitions with the same native clock.
    const clock = await page.evaluateHandle(() => ({
      now: performance.now.bind(performance),
      frame: requestAnimationFrame.bind(window),
    }));
    const step = async (control, selector, trigger = 'click') => {
      await control.focus();
      // Allow the same short decision time on each build. Measure the action to the first frame.
      await page.waitForTimeout(700);
      await page.evaluate(
        ({ target, trigger, clock }) => {
          document.addEventListener(
            trigger,
            () => {
              const start = clock.now();
              const observer = new MutationObserver(() => {
                if (!document.querySelector(target)) return;
                observer.disconnect();
                clock.frame(() => {
                  window.arrival = clock.now() - start;
                });
              });
              observer.observe(document.body, { childList: true, subtree: true });
            },
            { once: true, capture: true },
          );
          window.arrival = null;
        },
        { target: selector, trigger, clock },
      );
      await control.click();
      await page.waitForFunction(() => window.arrival !== null, undefined, { timeout: 10000 });
      return page.evaluate(() => Math.round(window.arrival));
    };
    await page.locator('button.pick').first().click();
    const home = await step(
      page.locator('#buyers button.pick').filter({ hasText: 'Lucía' }),
      '.spotlight h1',
    );
    const queue = await step(page.locator('.spotlight a').first(), 'app-sale-queue .gate');
    const turn = await waitForTurn(page, { realTime: args.includes('--real-queue') });
    const event = await step(turn, 'app-ticket-options');
    await page.getByRole('button', { name: 'Agregar entrada General' }).click();
    const checkout = await step(
      page.getByRole('link', { name: 'Continuar' }),
      'app-checkout-actions',
    );
    await page.getByRole('textbox', { name: 'Referencia de pago' }).fill('PM-341190');
    const receipt = await step(
      page.getByRole('button', { name: /Simular pago aprobado/ }),
      'app-confirmation a[href^="/my-tickets/"]',
      'submit',
    );
    return {
      'Selector a portada (ms)': home,
      'Portada a fila (ms)': queue,
      'Turno a evento (ms)': event,
      'Evento a compra (ms)': checkout,
      'Pago a recibo (ms)': receipt,
    };
  } finally {
    await page.close();
  }
}

async function scan(browser) {
  const qr = qrcode(0, 'M');
  qr.addData('BLX-CMF-GEN-1001');
  qr.make();
  const buffer = Buffer.from(qr.createDataURL(31, 124).split(',')[1], 'base64');
  const page = await mobilePage(browser);
  try {
    await useAccount(page, scannerUser);
    await page.goto(localUrl(scannerPath), {
      waitUntil: 'networkidle',
    });
    const input = page.getByLabel('Leer QR desde una imagen');
    await input.waitFor({ state: 'attached' });
    await page.evaluate(() => {
      window.longTasks = [];
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) window.longTasks.push(entry.duration);
      }).observe({ type: 'longtask' });
    });
    await input.setInputFiles({ name: 'entrada.gif', mimeType: 'image/gif', buffer });
    await page.getByRole('button', { name: 'Confirmar ingreso' }).waitFor({ timeout: 10000 });
    return await page.evaluate(() => Math.round(Math.max(0, ...window.longTasks)));
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chromium' });
async function median(measurement) {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await measurement());
  return Object.fromEntries(
    Object.keys(runs[0]).map((key) => [key, runs.map((r) => r[key]).sort((a, b) => a - b)[1]]),
  );
}
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const report = {};
  for (const [name, ...settings] of fixtures) {
    report[name] = await median(() => measure(browser, ...settings));
  }
  console.log(
    'Medianas de 3 cargas por página a 4 Mbps, 80 ms de latencia y CPU ×4.',
    realImages ? 'Fotos reales.' : 'Portadas locales.',
  );
  console.table(report);
  const navigation = await median(() => journey(browser));
  console.table([navigation]);
  if (check) {
    const failures = [];
    for (const [name, metrics] of Object.entries(report)) {
      for (const [metric, max] of Object.entries({
        'FCP (ms)': 1800,
        'LCP (ms)': 2500,
        Desplazamiento: 0.05,
        ...(realImages && photoLimits[name] !== undefined
          ? { 'Fotos (kB)': photoLimits[name] }
          : {}),
      })) {
        if (!Number.isFinite(metrics[metric]) || metrics[metric] > max)
          failures.push(`${name} · ${metric} = ${metrics[metric]} > ${max}`);
      }
    }
    for (const [step, ms] of Object.entries(navigation)) {
      // Payment includes the inventory transaction and ticket issuance, not just navigation.
      const max = step === 'Pago a recibo (ms)' ? 650 : 400;
      if (!Number.isFinite(ms) || ms > max) failures.push(`${step} = ${ms} > ${max}`);
    }
    if (failures.length) {
      console.error('Se superaron los límites de rendimiento', failures);
      process.exitCode = 1;
    } else console.log('Rendimiento dentro de los límites.');
  }
  if (check) {
    await verifyStartupPreviews(browser, localUrl);
    await verifyRouteRecovery(browser, root, localUrl);
  }
  const tasks = [];
  for (let i = 0; i < 3; i++) tasks.push(await scan(browser));
  console.log(
    'Tarea más larga en la interfaz por lectura QR en ms (0 si ninguna alcanzó 50 ms)',
    tasks,
  );
} finally {
  server.close();
  await browser.close();
}
