import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) =>
    route.fulfill({ path: 'public/event-cover.svg' }),
  );
});

test('a small thumbnail and the main poster load before distant cards', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.spotlight .cover');
  const width = (image: HTMLImageElement) =>
    Number(new URL(image.currentSrc).searchParams.get('w'));
  await expect(hero).toBeVisible();
  await hero.evaluate((img: HTMLImageElement) => img.decode());
  const preload = page.locator('link[rel="preload"][as="image"]');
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
  const startup = page.locator('app-root > [role=status]');
  try {
    await expect(startup).toBeVisible();
    await expect(startup).toContainText('Bolexa');
  } finally {
    resume();
  }
  const poster = page.locator('app-event-detail header.poster img');
  await expect(poster).toBeVisible();
  await expect(startup).toHaveCount(0);
  const preload = page.locator('link[rel="preload"][as="image"]');
  await expect(preload).toHaveAttribute('imagesrcset', (await poster.getAttribute('srcset'))!);
  await expect(preload).toHaveAttribute('imagesizes', (await poster.getAttribute('sizes'))!);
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
