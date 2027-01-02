import { chooseAccount, openHome } from '../scripts/demo-account.mjs';
import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test('blocked covers keep a poster, ticket selection and keyboard access', async ({
  page,
  hasTouch,
}) => {
  await page.route('**/covers/*.avif', (route) => route.abort());
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
  await openHome(page);
  const hero = page.getByRole('region', { name: 'Eventos destacados' });
  const image = hero.locator('img.cover');
  await expect(image).toHaveAttribute('src', '/event-cover.svg');
  await expect(image).not.toHaveAttribute('srcset', /.+/);
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await hero.getByRole('link', { name: /Ver fila virtual/ }).click();
  await enterSale(page);
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  if (hasTouch) {
    await expect(page.locator('app-zone-selection main')).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Elige tus entradas' })).toBeInViewport();
    await expect(add).toBeInViewport();
  }
  await add.press('Enter');
  if (hasTouch) {
    const summary = page.locator('app-zone-total button');
    await expect(summary).toHaveAccessibleDescription('Ver desglose de la selección');
    await summary.tap();
    await page.getByRole('button', { name: 'Vaciar selección' }).press('Escape');
    await expect(summary).toBeFocused();
  }
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Completa tu compra' })).toBeVisible();
  await expect(page.locator('app-checkout-page app-event-summary img')).toHaveAttribute(
    'src',
    '/event-cover.svg',
  );
});

test('ticket selection remains available when recommendations load on scroll', async ({
  page,
  isMobile,
}) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
  // The recommendations belong to the event page, not to the timed zone picker.
  await page.goto('/events/final-de-temporada');
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await expect(add).toBeEnabled();
  if (isMobile) await expect(page.locator('app-related-events')).toHaveCount(0);
  const recommendations = page.getByRole('region', { name: 'También te puede interesar' });
  const information = page.getByRole('link', { name: /Ver mapa/ });
  await add.click();
  await information.scrollIntoViewIfNeeded();
  await expect(information).toBeVisible();
  await information.press('End');
  await expect(recommendations.getByRole('link').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continuar' })).toHaveAttribute(
    'href',
    /tt-final-general=1/,
  );
});

test('organizer can edit inventory from the sales panel and keep the section when changing events', async ({
  page,
}) => {
  await page.goto('/sell');
  await expect(page.getByRole('link', { name: /Ver evento de ejemplo/ })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Ver panel de ventas' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen de ventas' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Organizador', exact: true })
    .getByRole('link', { name: 'Eventos' })
    .click();
  await page
    .getByRole('navigation', { name: 'Gestionar Caracas Music Fest' })
    .getByRole('link', { name: 'Entradas' })
    .click();
  const edit = page.getByRole('button', { name: 'Editar General' });
  await edit.click();
  const heading = page.getByRole('heading', { name: /Editar tipo de entrada.*General/ });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  const capacity = page.getByRole('spinbutton', { name: 'Cantidad total' });
  await capacity.fill('2');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('alert')).toContainText('Hay 84 cupos ocupados');
  await expect(capacity).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Cancelar edición' }).click();
  await expect(edit).toBeFocused();
  await page
    .getByRole('combobox', { name: 'Gestionar evento' })
    .selectOption('event-noches-stand-up');
  await expect(page).toHaveURL(/event-noches-stand-up\/ticket-types$/);
  await expect(page.getByRole('button', { name: 'Editar Platea' })).toBeVisible();
});

test('gate search across venue and organizer recovers from no results', async ({ page }) => {
  await page.goto('/');
  await chooseAccount(page, /Carlos Entrada/);
  const input = page.getByRole('searchbox', { name: /Buscar evento/ });
  await input.fill('sin-coincidencias');
  await expect(page.getByText(/No encontramos eventos/)).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar' }).click();
  await expect(input).toBeFocused();
  await input.fill('CCCT ávila');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('link', { name: 'Abrir escáner · Caracas Music Fest' }).click();
  await expect(page.getByRole('button', { name: 'Abrir cámara' })).toBeVisible();
});
