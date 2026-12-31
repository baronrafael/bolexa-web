import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) =>
    route.fulfill({ path: 'public/event-cover.svg' }),
  );
});

// The Windows WebKit port can lack an AVIF decoder. Check a real bundled
// cover independently of the component and still require a working local poster.
async function supportsAvif(page: Page) {
  const sources = await page
    .locator('link[rel="preload"][as="image"][fetchpriority="high"]')
    .getAttribute('imagesrcset');
  const first = sources?.split(' ')[0];
  expect(first).toMatch(/^\/covers\/.+\.avif$/);
  const response = await page.request.get(first!);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/avif');
  return page.evaluate(
    async (data) => {
      const test = new Image();
      test.src = 'data:image/avif;base64,' + data;
      return test.decode().then(
        () => true,
        () => false,
      );
    },
    (await response.body()).toString('base64'),
  );
}

test('a small thumbnail and the main poster load before distant cards', async ({ page }) => {
  // At desktop width the four upcoming cards now share a single row.
  const { width: screenWidth } = page.viewportSize()!;
  if (screenWidth >= 1120) await page.setViewportSize({ width: screenWidth, height: 680 });
  await page.goto('/');
  const hero = page.locator('.spotlight .cover');
  const width = (image: HTMLImageElement) => Number(/-(\d+)\.avif$/.exec(image.currentSrc)?.[1]);
  await expect(hero).toBeVisible();
  await hero.evaluate((img: HTMLImageElement) => img.decode());
  const preload = page.locator('link[rel="preload"][as="image"][fetchpriority="high"]');
  const avif = await supportsAvif(page);
  if (avif)
    await expect(preload).toHaveAttribute('imagesrcset', (await hero.getAttribute('srcset'))!);
  else await expect(hero).toHaveAttribute('src', '/event-cover.svg');
  await expect(preload).toHaveAttribute('imagesizes', (await hero.getAttribute('sizes'))!);
  if (avif) expect(await hero.evaluate(width)).toBeGreaterThanOrEqual(384);
  const last = page.locator('app-event-card').last();
  await expect(last).toBeAttached();
  expect((await last.boundingBox())!.y).toBeGreaterThan(page.viewportSize()!.height + 240);
  await expect(last.locator('img')).toHaveCount(0);
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('img')).toBeVisible();
  await page.goto('/checkout/event-final-temporada?tt-final-general=1');
  const thumbnail = page.locator('app-checkout-page app-event-summary img');
  await thumbnail.evaluate((img: HTMLImageElement) => img.decode());
  await expect(preload).toHaveCount(0);
  if (!avif) {
    await expect(thumbnail).toHaveAttribute('src', '/event-cover.svg');
    return;
  }
  const size = await thumbnail.evaluate(width);
  expect(size).toBeGreaterThan(0);
  // At 144 CSS pixels a 2x tablet needs the 320px variant. Phones still use 160px.
  const pixels = await thumbnail.evaluate(
    (el) => el.getBoundingClientRect().width * devicePixelRatio,
  );
  expect(size).toBeLessThanOrEqual(pixels > 160 ? 320 : 160);
});

async function duringStartup<T>(page: Page, path: string, read: () => Promise<T>): Promise<T> {
  let resume!: () => void;
  const hold = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route('**/main*.js*', async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator('.startup[role=status], app-public-page.startup')).toBeVisible();
    return await read();
  } finally {
    resume();
  }
}

test('account, checkout and staff screens start with a stable brand and no home poster', async ({
  page,
}) => {
  for (const [path, user, brand] of [
    ['/profile', 'user-andrea', 'Bolexa'],
    ['/my-tickets', 'user-andrea', 'Bolexa'],
    ['/checkout/event-caracas-music-fest?tt-cmf-general=1', 'user-andrea', 'Bolexa'],
    ['/organizer/dashboard', 'user-producciones-avila', 'Bolexa'],
    ['/scan/events', 'user-carlos-entrada', 'Bolexa Scan'],
  ]) {
    await page.addInitScript(
      ({ path, user }) => {
        if (location.pathname === path.split('?')[0])
          localStorage.setItem('bolexa.current-user-id.v1', user);
      },
      { path, user },
    );
    const before = await duringStartup(page, path, async () => {
      const header = page.locator('.startup .brand-link');
      await expect(header).toHaveText(brand);
      await expect(page.locator('.startup .work-start')).toBeVisible();
      await expect(page.locator('.startup .art')).toBeHidden();
      // The deliberately paused module prevents full document readiness in some engines.
      await page.evaluate(async () => {
        await document.fonts.load('810 20px Outfit');
      });
      return header.boundingBox();
    });
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.startup')).toBeHidden();
    const after = await page.locator('app-root .brand-link:visible').first().boundingBox();
    expect(Math.abs(before!.x - after!.x)).toBeLessThan(3);
    expect(Math.abs(before!.y - after!.y)).toBeLessThan(3);
  }
});
test('the home poster keeps its size and position as the page takes over', async ({ page }) => {
  if (page.viewportSize()!.width < 640) await page.setViewportSize({ width: 320, height: 680 });
  const before = await duringStartup(page, '/', async () => {
    await expect(page.locator('body')).toHaveCSS('font-family', /^Outfit/);
    return page.locator('.startup .art').boundingBox();
  });
  const poster = page.locator('.spotlight .art');
  await expect(poster).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const after = await poster.boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(before![key] - after![key]), key).toBeLessThan(2);
  }
});

test('the initial header persists while the application loads and gives way to the event', async ({
  page,
}) => {
  const startup = page.locator('.startup[role=status], app-public-page.startup');
  await duringStartup(page, '/events/noches-de-stand-up', async () => {
    await expect(startup).toContainText('Bolexa');
    await expect(startup.locator('.brand-link')).toHaveCSS('color', 'rgb(248, 250, 252)');
    await expect(startup).toHaveCSS('background-color', 'rgb(5, 7, 13)');
  });
  const poster = page.locator('app-event-detail header.poster img');
  await expect(poster).toBeVisible();
  await expect(startup).toBeHidden();
  const preload = page.locator('link[rel="preload"][as="image"][fetchpriority="high"]');
  if (await supportsAvif(page))
    await expect(preload).toHaveAttribute('imagesrcset', (await poster.getAttribute('srcset'))!);
  else await expect(poster).toHaveAttribute('src', '/event-cover.svg');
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
  const avif = await supportsAvif(page);
  for (const img of await photos.all()) {
    const source = await img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      return new URL(el.currentSrc).pathname;
    });
    if (avif) expect(source).toMatch(/^\/covers\/.+\.avif$/);
    else expect(source).toBe('/event-cover.svg');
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
      if (
        event.animationName === 'page-in' &&
        event.target instanceof HTMLElement &&
        event.target.matches('main')
      ) {
        document.documentElement.dataset['pages'] = String(++count);
      }
    });
  });
  await page.goto('/');
  const root = page.locator('html');
  const featured = page.locator('.spotlight a').first();
  await expect(featured).toBeVisible();
  await expect(root).not.toHaveAttribute('data-pages');
  await featured.click();
  await enterSale(page);
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await expect(add).toBeEnabled();
  await expect(page.locator('main')).toBeFocused();
  await expect(root).toHaveAttribute('data-pages', '1');
  // A pointer tap does not focus a button on WebKit. Exercise keyboard focus explicitly.
  await add.press('Enter');
  await page.waitForURL(/tt-cmf-general=1/);
  await expect(add).toBeFocused();
  await expect(root).toHaveAttribute('data-pages', '1');
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.locator('app-checkout-actions')).toBeVisible();
  await expect(root).toHaveAttribute('data-pages', '2');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(page.locator('app-ticket-options output').first()).toHaveText('1');
  await expect(page.locator('main')).toBeFocused();
  await expect(page.locator('main')).toHaveCSS('animation-name', 'none');
  await expect(root).toHaveAttribute('data-pages', '2');
});
