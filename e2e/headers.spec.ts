import { expect, test, type Page } from '@playwright/test';
import { chooseAccount, openHome } from '../scripts/demo-account.mjs';

const header = (page: Page) => page.locator('.shell-header');
const account = (page: Page) => page.getByRole('button', { name: /^Mi cuenta ·/ });
const panel = (page: Page) => page.getByRole('region', { name: 'Mi cuenta' });

test('buyer shortcuts, guest navigation and sign-in stay separate from demo roles', async ({
  page,
}) => {
  await openHome(page);
  const button = account(page);
  await button.click();
  const menu = panel(page);
  await expect(menu.getByRole('link')).toHaveCount(8);
  await expect(menu.getByRole('link', { name: 'Historial de compras' })).toHaveAttribute(
    'href',
    '/my-tickets?vista=compras',
  );
  await expect(menu.getByRole('link', { name: 'Reventa de entradas' })).toHaveAttribute(
    'href',
    '/resale?vista=vender',
  );
  await expect(menu.getByRole('link', { name: 'Ayuda y soporte' })).toHaveAttribute(
    'href',
    '/security/new',
  );
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  await button.click();
  await menu.getByRole('link', { name: 'Mi perfil' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(menu).toBeHidden();
  await button.click();
  await menu.getByRole('button', { name: 'Cerrar sesión' }).click();
  const login = header(page).getByRole('button', { name: 'Iniciar sesión' });
  await expect(login).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Explorar como visitante/ }).click();
  await expect(login).toBeVisible();
  await expect(header(page).getByRole('link', { name: /Notificaciones/ })).toHaveCount(0);
  if (page.viewportSize()!.width < 1024) {
    await header(page).locator('summary').click();
    await expect(header(page).locator('details a[href="/events"]')).toBeVisible();
    await page.keyboard.press('Escape');
  }
  for (const path of [
    '/profile',
    '/my-tickets/ticket-1001',
    '/checkout/event-final-temporada?tt-final-general=1',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/access-denied/);
    await expect(page.getByAltText('Código QR de tu entrada')).toHaveCount(0);
  }
  await login.click();
  await page.getByRole('button', { name: /Lucía/ }).click();
  await expect(account(page)).toHaveAccessibleName(/Lucía/);
  await expect(page).toHaveURL(/\/$/);
});
test('signing in from a featured event keeps the event and enters its queue', async ({ page }) => {
  await openHome(page);
  await account(page).click();
  await panel(page).getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(header(page).getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
  await page.goto('/events/caracas-music-fest?city=Caracas');
  await expect(page.getByText('Vista de consulta')).toBeVisible();
  await header(page).getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByRole('button', { name: /Andrea/ }).click();
  await expect(page.locator('[data-phase="welcome"]')).toBeVisible();
  await expect(page).toHaveURL(/events\/caracas-music-fest\?city=Caracas$/);
});

test('the mobile dock has five distinct links and event and checkout keep a single header row', async ({
  page,
}) => {
  await openHome(page);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 840 });
    await expect(header(page).locator('.dock-nav a:visible')).toHaveCount(5);
  }
  await page.goto('/events/final-de-temporada');
  await expect(header(page).locator('nav')).toBeHidden();
  await page.goto('/checkout/event-final-temporada?tt-final-general=2');
  const back = header(page).getByRole('link', { name: 'Volver al evento' });
  await expect(back).toHaveAttribute('href', /tt-final-general=2/);
  await expect(header(page).locator('a:visible,button:visible')).toHaveCount(2);
  await back.click();
  await expect(page.locator('app-ticket-options output').first()).toHaveText('2');
});
test('staff can reach outstanding payments and change gate event without reusing the QR', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await chooseAccount(page, /Producciones Avila/);
  await expect(page).toHaveURL(/organizer\/dashboard$/);
  await page.setViewportSize({ width: 320, height: 780 });
  const h = header(page);
  await expect(h.getByRole('link', { name: 'Crear evento' })).toBeVisible();
  expect(
    Math.abs(
      (await h.locator('.brand-link').boundingBox())!.y -
        (await h.locator('.create').boundingBox())!.y,
    ),
  ).toBeLessThan(3);
  await h.getByRole('link', { name: /Notificaciones/ }).click();
  await expect(page.getByRole('heading', { name: 'Pagos por revisar' })).toBeVisible();
  await chooseAccount(page, /Carlos Entrada/);
  await expect(page).toHaveURL(/scan\/events$/);
  await page.goto('/scan/events/event-caracas-music-fest/scanner?qr=BLX-CMF-GEN-001');
  const event = h.getByRole('combobox', { name: 'Evento activo' });
  await event.selectOption('event-noches-stand-up');
  await expect(page).toHaveURL(/event-noches-stand-up\/scanner$/);
  await expect(h.getByText('Guardado local')).toBeVisible();
  try {
    await context.setOffline(true);
    await expect(h.getByText('Sin conexión')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(h.getByText('En línea')).toBeVisible();
});
