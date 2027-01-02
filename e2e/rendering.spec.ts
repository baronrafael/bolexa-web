import { openHome, chooseAccount } from '../scripts/demo-account.mjs';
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
  const first = '/covers/1533174072545-7a4b6ad7a6c3-384.avif';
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
  await openHome(page);
  const hero = page.locator('.spotlight .cover');
  const width = (image: HTMLImageElement) => Number(/-(\d+)\.avif$/.exec(image.currentSrc)?.[1]);
  await expect(hero).toBeVisible();
  const preload = page.locator('link[rel="preload"][as="image"][fetchpriority="high"]');
  const avif = await supportsAvif(page);
  if (!avif) await expect(hero).toHaveAttribute('src', '/event-cover.svg');
  // Wait for the source switch before decoding on engines without AVIF.
  await hero.evaluate((img: HTMLImageElement) => img.decode());
  await expect(hero).toHaveAttribute('fetchpriority', 'high');
  if (avif) expect(await hero.evaluate(width)).toBeGreaterThanOrEqual(384);
  const last = page.locator('app-event-card').last();
  await expect(last).toBeAttached();
  expect((await last.boundingBox())!.y).toBeGreaterThan(page.viewportSize()!.height + 240);
  await expect(last.locator('img')).toHaveCount(0);
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('img')).toBeVisible();
  await page.goto('/checkout/event-final-temporada?tt-final-general=1');
  const thumbnail = page.locator('app-checkout-page app-event-summary img');
  if (!avif) await expect(thumbnail).toHaveAttribute('src', '/event-cover.svg');
  await thumbnail.evaluate((img: HTMLImageElement) => img.decode());
  await expect(preload).toHaveCount(0);
  if (!avif) return;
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
    if (path === '/') await expect(page.locator('html')).toHaveAttribute('data-demo-entry', '');
    else await expect(page.locator('.startup[role=status], app-public-page.startup')).toBeVisible();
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
          sessionStorage.setItem('bolexa.current-user-id.v1', user);
      },
      { path, user },
    );
    const before = await duringStartup(page, path, async () => {
      const header = page.locator('.startup .brand-link');
      await expect(header).toHaveText(brand);
      const word = header.locator('.brand-word');
      await expect(word).toHaveText('Bolexa');
      await expect(word).toHaveCSS('background-image', /^url\(/);
      await expect(page.locator('.startup .work-start')).toBeVisible();
      await expect(page.locator('.startup .art')).toBeHidden();
      // The deliberately paused module prevents full document readiness in some engines.
      await page.evaluate(async () => {
        await document.fonts.load('810 20px Onest');
      });
      return word.boundingBox();
    });
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.startup')).toBeHidden();
    const nav = page.locator('app-root .brand-link:visible').first();
    await expect(nav).toHaveText(brand);
    const word = nav.locator('.brand-word');
    await expect(word).toHaveCSS('background-image', /^url\(/);
    const after = await word.boundingBox();
    expect(after!.width).toBeGreaterThan(88);
    expect(Math.abs(before!.width - after!.width)).toBeLessThan(1);
    expect(Math.abs(before!.x - after!.x)).toBeLessThan(3);
    expect(Math.abs(before!.y - after!.y)).toBeLessThan(3);
  }
});

test('the header stays readable with fonts blocked and in high contrast', async ({
  page,
  browserName,
}) => {
  await page.route('**/fonts/*.woff2', (route) => route.abort());
  await openHome(page);
  const link = page.getByRole('link', { name: 'Inicio de Bolexa' });
  const word = link.locator('.brand-word');
  await expect(word).toBeVisible();
  await expect(word).toHaveText('Bolexa');
  const marks = await page.evaluate(async () => {
    const word = document.querySelector('app-root header .brand-word')!;
    const logo = getComputedStyle(word).backgroundImage.match(/^url\(["']?(.+?)["']?\)$/)?.[1];
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href;
    const touch = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')?.href;
    // With request routing active, Playwright suppresses the browser's implicit /favicon.ico.
    // Request the same file explicitly as an image, just like the SVG and touch icon.
    return Promise.all(
      [logo, favicon, touch, '/favicon.ico?asset'].map(async (src) => {
        if (!src) return false;
        const img = new Image();
        img.src = src;
        await img.decode();
        return img.naturalWidth > 0;
      }),
    );
  });
  expect(marks).toEqual([true, true, true, true]);
  if (browserName === 'chromium') {
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(word).toHaveCSS('background-image', 'none');
    await expect(word).toHaveCSS('text-indent', '0px');
    await expect(link).toHaveAccessibleName('Inicio de Bolexa');
  }
});

test('the role picker preloads only its own image and never flashes the storefront', async ({
  page,
}) => {
  await duringStartup(page, '/', async () => {
    await expect(page.locator('.startup')).toBeHidden();
    await expect(page.locator('app-root')).toBeEmpty();
    await expect(page.locator('link[rel=preload][as=image]')).toHaveCount(1);
  });
  const cover = page.locator('#photo img');
  await expect(cover).toBeVisible();
  const wide = await page.evaluate(() => matchMedia('(min-width:54rem)').matches);
  const responsive = wide ? page.locator('#photo source') : cover;
  if (!wide) await expect(cover).not.toHaveAttribute('srcset', /1280w/);
  await expect(page.locator('link[rel=preload][as=image]')).toHaveAttribute(
    'imagesizes',
    (await responsive.getAttribute('sizes'))!,
  );
  const sources = (value: string | null) => value?.trim().replace(/\s+/g, ' ');
  expect(
    sources(await page.locator('link[rel=preload][as=image]').getAttribute('imagesrcset')),
  ).toBe(sources(await responsive.getAttribute('srcset')));
  await expect(page.locator('link[data-first-cover]')).toHaveCount(0);
  await expect(page.locator('app-home')).toHaveCount(0);
});

test('the initial header persists while the application loads and gives way to the event', async ({
  page,
}) => {
  const startup = page.locator('.startup[role=status], app-public-page.startup');
  await duringStartup(page, '/events/noches-de-stand-up', async () => {
    await expect(startup).toContainText('Bolexa');
    await expect(startup.locator('.brand-link')).toHaveCSS('color', 'rgb(248, 250, 252)');
    await expect(startup).toHaveCSS('background-color', 'rgb(7, 22, 25)');
  });
  const poster = page.locator('app-seat-selection app-zone-banner img');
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
  await openHome(page);
  const poster = page.locator('.spotlight .poster-title');
  await expect(poster).toHaveCSS('font-family', /^Anton/);
  await expect(page.locator('.startup')).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('font-family', /^Onest/);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.status === 'loaded')
      .map((face) => face.family);
  });
  expect(fonts).toEqual(expect.arrayContaining(['Anton', 'Onest']));
  const photos = page.locator('.billboard img:visible');
  await expect(photos).toHaveCount(3);
  const avif = await supportsAvif(page);
  for (const img of await photos.all()) {
    if (!avif) await expect(img).toHaveAttribute('src', '/event-cover.svg');
    const source = await img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      return new URL(el.currentSrc).pathname;
    });
    if (avif) expect(source).toMatch(/^\/covers\/.+\.avif$/);
    else expect(source).toBe('/event-cover.svg');
  }
  expect(external).toEqual([]);
  for (const width of [393, 390, 375, 368, 360, 320]) {
    await page.setViewportSize({ width, height: 740 });
    const price = await page.locator('.spotlight .price').boundingBox();
    const action = await page.locator('.spotlight .booking a').boundingBox();
    expect(price!.x + price!.width, width + 'px').toBeLessThan(action!.x);
    expect(Math.abs(action!.y - price!.y), width + 'px').toBeLessThan(10);
  }
});

test('theatre and conference posters retain the original title case as the app takes over', async ({
  page,
}) => {
  for (const slug of ['noches-de-stand-up', 'tech-summit-venezuela']) {
    const title = await duringStartup(page, '/events/' + slug, async () => {
      const preview = page.locator('.startup .detail-start .poster-title');
      await expect(preview).toHaveCSS('font-family', /^Onest/);
      await expect(preview).toHaveCSS('text-transform', 'none');
      return preview.innerText();
    });
    const theatre = slug === 'noches-de-stand-up';
    const live = page.locator(theatre ? 'app-seat-selection .event-name' : '.poster h1');
    await expect(live).toHaveCSS('font-family', /^Onest/);
    await expect(live).toHaveCSS('text-transform', 'none');
    if (theatre) await expect(live).toHaveAccessibleName(title);
    else await expect(live).toHaveText(title);
  }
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
    await openHome(page);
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
    ['.more h2', 'Onest'],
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
  await chooseAccount(page, /Lucía/);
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
  await expect(
    page.getByRole('group', { name: 'Cantidad de General' }).locator('output'),
  ).toHaveText('1');
  await expect(page.locator('main')).toBeFocused();
  await expect(page.locator('main')).toHaveCSS('animation-name', 'none');
  await expect(root).toHaveAttribute('data-pages', '2');
});
