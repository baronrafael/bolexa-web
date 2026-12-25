import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) =>
    route.fulfill({ path: 'public/event-cover.svg' }),
  );
});

test('a small thumbnail and the main poster load before distant cards', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.spotlight .cover');
  const width = (image: HTMLImageElement) => Number(/-(\d+)\.avif$/.exec(image.currentSrc)?.[1]);
  await expect(hero).toBeVisible();
  await hero.evaluate((img: HTMLImageElement) => img.decode());
  const preload = page.locator('link[rel="preload"][as="image"][fetchpriority="high"]');
  await expect(preload).toHaveAttribute('imagesrcset', (await hero.getAttribute('srcset'))!);
  await expect(preload).toHaveAttribute('imagesizes', (await hero.getAttribute('sizes'))!);
  expect(await hero.evaluate(width)).toBeGreaterThanOrEqual(384);
  const last = page.locator('app-event-card').last();
  await expect(last).toBeAttached();
  await expect(last.locator('img')).toHaveCount(0);
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('img')).toBeVisible();
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  const thumbnail = page.locator('app-checkout-event-summary img');
  await thumbnail.evaluate((img: HTMLImageElement) => img.decode());
  await expect(preload).toHaveCount(0);
  const size = await thumbnail.evaluate(width);
  expect(size).toBeGreaterThan(0);
  expect(size).toBeLessThanOrEqual(160);
});

test('the initial header persists while the application loads and gives way to the event', async ({
  page,
}) => {
  let resume!: () => void;
  const hold = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route('**/main*.js*', async (route) => {
    await hold;
    await route.continue();
  });
  const opening = page.goto('/events/noches-de-stand-up', { waitUntil: 'commit' });
  await opening;
  const startup = page.locator('.startup[role=status]');
  try {
    await expect(startup).toBeVisible();
    await expect(startup).toContainText('Bolexa');
    await expect(startup.locator('.brand-link')).toHaveCSS('color', 'rgb(248, 250, 252)');
    await expect(startup).toHaveCSS('background-color', 'rgb(5, 7, 13)');
  } finally {
    resume();
  }
  const poster = page.locator('app-event-detail header.poster img');
  await expect(poster).toBeVisible();
  await expect(startup).toBeHidden();
  const preload = page.locator('link[rel="preload"][as="image"][fetchpriority="high"]');
  await expect(preload).toHaveAttribute('imagesrcset', (await poster.getAttribute('srcset'))!);
  await expect(preload).toHaveAttribute('imagesizes', (await poster.getAttribute('sizes'))!);
});

test('the mobile billboard uses local fonts and photos from the first view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname === 'images.unsplash.com') external.push(request.url());
  });
  await page.goto('/');
  const poster = page.locator('.spotlight .poster-title');
  await expect(poster).toHaveCSS('font-family', /^Anton/);
  await expect(page.locator('.startup')).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('font-family', /^Outfit/);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.status === 'loaded')
      .map((face) => face.family);
  });
  expect(fonts).toEqual(expect.arrayContaining(['Anton', 'Outfit']));
  const photos = page.locator('.billboard img:visible');
  await expect(photos).toHaveCount(3);
  for (const img of await photos.all()) {
    const source = await img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      return new URL(el.currentSrc).pathname;
    });
    expect(source).toMatch(/^\/covers\/.+\.avif$/);
  }
  expect(external).toEqual([]);
});

test('late fonts replace the system fallback in both the interface and the poster', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Reading rendered fonts requires the Chromium DevTools protocol.',
  );
  let resume!: () => void;
  const hold = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route('**/fonts/*.woff2', async (route) => {
    await hold;
    await route.continue();
  });
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.more h2')).toBeVisible();
    // Let the browser paint with the fallback before the local font arrives.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  } finally {
    resume();
  }
  await page.evaluate(() => document.fonts.ready);
  const { root } = await session.send('DOM.getDocument');
  for (const [selector, family] of [
    ['.more h2', 'Outfit'],
    ['.spotlight h1', 'Anton'],
  ]) {
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    await expect
      .poll(async () => {
        const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
        return fonts
          .filter((face) => face.isCustomFont)
          .map((face) => face.familyName)
          .join(' ');
      })
      .toContain(family);
  }
});

test('page motion follows navigation, keeps focus and respects reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    let count = 0;
    document.addEventListener('animationstart', (event) => {
      if (event.animationName === 'page-in')
        document.documentElement.dataset['pages'] = String(++count);
    });
  });
  await page.goto('/');
  const root = page.locator('html');
  await page.locator('.spotlight a').first().click();
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await expect(add).toBeEnabled();
  await expect(page.locator('main')).toBeFocused();
  const supported = await page.evaluate(() => 'startViewTransition' in document);
  if (supported) await expect(root).toHaveAttribute('data-pages', '1');
  await add.click();
  await page.waitForURL(/tt-cmf-general=1/);
  await expect(add).toBeFocused();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.locator('app-checkout-actions')).toBeVisible();
  if (supported) await expect(root).toHaveAttribute('data-pages', '2');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(page.locator('app-ticket-options output').first()).toHaveText('1');
  await expect(page.locator('main')).toBeFocused();
  if (supported) await expect(root).toHaveAttribute('data-pages', '2');
});
