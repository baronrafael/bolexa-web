import { expect, test, type Page } from '@playwright/test';
import { chooseAccount } from '../scripts/demo-account.mjs';

const main = (page: Page) => page.getByRole('main');
const rows = (page: Page) => main(page).getByRole('link', { name: /Ver QR/ });
async function noOverflow(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
}

test('keeps both passes reachable above navigation and opens the correct QR on return', async ({
  page,
}, info) => {
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/my-tickets');
  const entry = main(page).getByRole('article');
  await expect(entry).toHaveCount(1);
  await expect(entry.getByRole('heading', { name: /Caracas Music Fest/i })).toBeVisible();
  await expect(rows(page)).toHaveCount(2);
  await expect(main(page)).not.toContainText('BLX-');
  await noOverflow(page);
  const first = rows(page).first(),
    last = rows(page).last();
  await expect(first).toHaveAccessibleName(/1 de 2.*Andrea Perez.*Válida.*Ver QR/);
  await expect(last).toHaveAccessibleName(/2 de 2.*Andrea Perez.*Válida.*Ver QR/);
  for (const action of await entry.locator('.action').all()) {
    await expect
      .poll(() =>
        action.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return (
            b.height >= 44 &&
            [b.top + 2, b.bottom - 2].every((y) =>
              el.contains(document.elementFromPoint(b.x + b.width / 2, y)),
            )
          );
        }),
      )
      .toBe(true);
  }
  await last.press('Enter');
  await expect(page).toHaveURL(/my-tickets\/ticket-1002$/);
  const qr = page.getByAltText('Código QR de tu entrada');
  await expect(qr).toBeVisible();
  const second = await qr.getAttribute('src');
  await page.goBack();
  await expect(first).toBeVisible();
  await first.click();
  await expect(page).toHaveURL(/my-tickets\/ticket-1001$/);
  await expect(qr).toBeVisible();
  await expect(qr).not.toHaveAttribute('src', second!);
  await page.goBack();
  await expect(rows(page)).toHaveCount(2);
});

test('keeps the venue, calendar and map attached to the correct event without exposing admission', async ({
  page,
}) => {
  await page.goto('/my-tickets');
  const ticket = main(page).getByRole('article');
  await expect(ticket.getByText(/Terraza CCCT/)).toHaveCount(1);
  await expect(ticket).toContainText('Av. La Estancia');
  const map = ticket.getByRole('link', { name: /Cómo llegar/ });
  await expect(map).toHaveAttribute('target', '_blank');
  const url = new URL((await map.getAttribute('href'))!);
  expect(url.origin).toBe('https://www.google.com');
  expect(url.searchParams.get('destination')).toContain('Terraza CCCT, Av. La Estancia');
  const calendar = ticket.getByRole('link', { name: /Añadir al calendario/ });
  await expect(calendar).toHaveAttribute('download', 'caracas-music-fest.ics');
  const ics = decodeURIComponent((await calendar.getAttribute('href'))!);
  expect(ics).toContain('SUMMARY:Caracas Music Fest');
  expect(ics + url).not.toMatch(/BLX-|Andrea|ticket-100/);
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  await noOverflow(page);
  await expect(rows(page)).toHaveCount(2);
});

test('switches to an empty wallet with no stale entries, distinguishes offline mode and reaches the catalog', async ({
  page,
}, info) => {
  await page.goto('/my-tickets');
  await expect(rows(page)).toHaveCount(2);
  await chooseAccount(page, /Lucía/);
  await page.locator('.spotlight h1').waitFor();
  await page.goto('/my-tickets');
  const browse = main(page).getByRole('link', { name: 'Explorar eventos' });
  await expect(browse).toBeVisible();
  await expect(main(page)).toContainText('¿Esperas una transferencia?');
  await expect(main(page)).not.toContainText(/Andrea|BLX-|Acceso sin conexión listo/);
  await expect(main(page).locator('nav a')).toHaveCount(3);
  await expect(main(page).locator('nav .numeric')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(0);
  await page.context().setOffline(true);
  try {
    await expect(main(page)).toContainText('Vuelve a conectarte');
    await expect(browse).toHaveCount(0);
    await expect(main(page).getByRole('link', { name: /Compras|reventa/ })).toHaveCount(0);
  } finally {
    await page.context().setOffline(false);
  }
  await expect(browse).toBeVisible();
  if (info.project.name.endsWith('mobile')) await page.setViewportSize({ width: 320, height: 680 });
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  await noOverflow(page);
  await browse.press('Enter');
  await expect(page).toHaveURL(/\/events\/?$/);
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
});

test('a delayed or missing cover never blocks either pass', async ({ page }) => {
  let unblock!: () => void;
  const delay = new Promise<void>((resolve) => (unblock = resolve));
  await page.route('**/covers/caracas-music-fest-*.avif', async (route) => {
    await delay;
    await route.abort();
  });
  const image = main(page).locator('article img.cover');
  try {
    await page.goto('/my-tickets', { waitUntil: 'domcontentloaded' });
    await expect(rows(page)).toHaveCount(2);
    await expect(image).toHaveAttribute('src', /caracas-music-fest/);
    await expect(image).toHaveJSProperty('complete', false);
    await rows(page).last().click({ trial: true });
  } finally {
    unblock();
  }
  await expect(image).toHaveAttribute('src', /event-cover.svg/);
  await expect(main(page)).toContainText('Caracas Music Fest');
  await rows(page).first().click();
  await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
});
