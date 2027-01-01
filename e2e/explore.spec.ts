import { openHome } from '../scripts/demo-account.mjs';
import { expect, test } from '@playwright/test';

test('the chosen layout survives sorting, an event visit, reload and clearing filters', async ({
  page,
}) => {
  await page.goto('/events?city=Caracas');
  const list = page.getByRole('button', { name: 'Vista de lista' });
  const grid = page.getByRole('button', { name: 'Vista de cuadrícula' });
  const mobile = page.viewportSize()!.width < 640;
  await expect(list).toHaveAttribute('aria-pressed', String(mobile));
  const chosen = mobile ? grid : list;
  const view = mobile ? 'grid' : 'list';
  await chosen.click();
  await page.getByRole('combobox', { name: 'Ordenar por' }).selectOption('name');
  await expect(page).toHaveURL(new RegExp('view=' + view));
  const card = page.locator('app-event-card').filter({ hasText: 'Caracas Music Fest' });
  await expect(card.locator('app-ticket-date')).toHaveCount(mobile ? 1 : 0);
  await card.getByRole('link').click();
  await page.getByRole('link', { name: 'Volver a eventos' }).click();
  await expect(page).toHaveURL(/events\?city=Caracas&sort=name&view=/);
  await page.reload();
  await expect(chosen).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toHaveValue('name');
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page).toHaveURL('/events?view=' + view);
  await expect(chosen).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#events-search')).toBeFocused();
});

test('suggestions use the whole search bar and Enter goes to results without picking an event', async ({
  page,
}) => {
  await openHome(page);
  const home = page.getByRole('combobox', { name: /Buscar por evento/ });
  await home.fill('ca');
  const menu = page.getByRole('listbox');
  await expect(menu).toBeVisible();
  const width = await page.getByRole('search').evaluate((el) => el.clientWidth);
  expect(await menu.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(
    width - 2,
  );
  await expect
    .poll(() =>
      menu
        .locator('img')
        .first()
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await home.press('Escape');
  await home.press('ArrowUp');
  await expect(menu.getByRole('option').last()).toHaveAttribute('aria-selected', 'true');
  await expect(menu.getByRole('option').last()).toBeInViewport({ ratio: 0.99 });
  await home.press('Escape');
  await home.press('Enter');
  await expect(page).toHaveURL('/events?search=ca');
  const search = page.getByRole('combobox', { name: 'Buscar evento o lugar' });
  await search.fill('cá');
  await expect(menu).toBeVisible();
  await search.press('Enter');
  await expect(menu).toBeHidden();
  await expect(page.locator('#results')).toBeFocused();
  await expect(search).toHaveValue('cá');
  await expect(page.locator('app-event-card').first()).toContainText('Caracas Music Fest');
  await page.getByRole('button', { name: 'Limpiar', exact: true }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
});

test('a conflicting city can be removed without retyping the search or losing the order', async ({
  page,
}) => {
  await page.goto('/events?search=stand&city=Caracas&sort=name&view=list');
  await page.getByRole('button', { name: 'Buscar sin filtros' }).click();
  await expect(page).toHaveURL('/events?search=stand&sort=name&view=list');
  await expect(page.locator('#results')).toBeFocused();
  await expect(page.locator('app-event-card')).toContainText('Noches de Stand-Up');
  const search = page.locator('#events-search');
  await search.fill('festivalXYZ');
  await search.press('Enter');
  await page.getByRole('button', { name: 'Editar búsqueda' }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('festivalXYZ');
});

test('the filters and both views fit with enlarged text', async ({ page }) => {
  await page.goto('/events?budget=40&seated=1');
  await expect(page.locator('app-event-card')).toHaveCount(1);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  const fits = async () =>
    expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(0);
  const filters = page.getByRole('button', { name: /^Filtros/ });
  if (await filters.isVisible()) {
    await filters.click();
    await expect(page.getByLabel('Precio por entrada')).toHaveValue('40');
    await fits();
    await page.getByRole('button', { name: 'Ver 1 evento' }).click();
    await expect(page.locator('#results')).toBeFocused();
    await page.getByRole('button', { name: 'Quitar filtro Hasta US$40' }).click();
    await expect(
      page.getByRole('button', { name: 'Quitar filtro Butacas numeradas' }),
    ).toBeFocused();
  }
  for (const name of ['Vista de lista', 'Vista de cuadrícula']) {
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    await fits();
  }
});
