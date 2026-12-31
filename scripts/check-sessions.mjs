import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { staticServer } from './static-server.mjs';

// Compare the same screen after garbage collection, always within one SPA document.
// The first five cycles warm up lazy routes, fonts, caches and the QR renderer.
const server = staticServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chromium' });
const cycles = process.argv.includes('--extended') ? 120 : 30;
const baseURL = 'http://127.0.0.1:' + server.address().port;

async function run(mobile) {
  const page = await browser.newPage({
    baseURL,
    viewport: mobile ? { width: 360, height: 740 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'es-VE',
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(10000);
  const session = await page.context().newCDPSession(page);
  const label = mobile ? 'mobile' : 'desktop';
  try {
    await page.goto('/my-tickets');
    const ticket = page.locator('a[href*="ticket-1001"]').first();
    await expect(ticket).toBeVisible();
    const origin = await page.evaluate(() => performance.timeOrigin);
    const qr = page.getByRole('button', { name: 'Ampliar QR' });
    const modal = page.getByRole('dialog', { name: 'Código de acceso' });
    const close = modal.getByRole('button', { name: 'Cerrar' });
    for (let cycle = 1; cycle <= cycles; cycle++) {
      await ticket.click();
      await qr.click();
      await modal.getByRole('link', { name: 'Entrada siguiente' }).click();
      await expect(modal).toContainText('2 de 2');
      await close.click();
      await expect(qr).toBeFocused();
      await page.getByRole('link', { name: 'Volver a mis entradas' }).click();
      await expect(ticket).toBeVisible();
      if (cycle % 5 !== 0) continue;
      await page.evaluate(async () => {
        await document.fonts.ready;
        const transitions = document
          .getAnimations()
          .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
        await Promise.allSettled(transitions.map((a) => a.finished));
      });
      await session.send('HeapProfiler.collectGarbage');
      await session.send('HeapProfiler.collectGarbage');
      const { usedSize } = await session.send('Runtime.getHeapUsage');
      const { nodes, documents, jsEventListeners } = await session.send('Memory.getDOMCounters');
      const sample = {
        cycle,
        heapMiB: +(usedSize / 1048576).toFixed(2),
        nodes,
        documents,
        jsEventListeners,
      };
      console.log(label, JSON.stringify(sample));
      assert.equal(
        await page.evaluate(() => performance.timeOrigin),
        origin,
        'Unexpected full reload',
      );
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
try {
  await Promise.all([run(true), run(false)]);
} finally {
  await browser.close();
  server.close();
}
