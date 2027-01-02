import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';

test('editing a purchase keeps quantities, totals and filters after reload and back', async ({
  page,
}) => {
  await page.goto('/events/caracas-music-fest?city=Caracas');
  await enterSale(page);
  const add = (name: string) => page.getByRole('button', { name: 'Agregar entrada ' + name });
  await add('General').click();
  await add('VIP').click();
  await page.getByRole('link', { name: 'Continuar' }).click();
  const summary = page.locator('app-order-summary');
  await expect(summary).toContainText('118,80');
  const selection = page.locator('.booking summary');
  await expect(selection.getByText('1 × General')).toBeVisible();
  await expect(selection.getByText('1 × VIP')).toBeVisible();
  await selection.getByText('Editar selección').click();
  await add('General').click();
  await expect(summary).toContainText('156,60');
  await expect(summary).toContainText('11,60');
  await page.reload();
  await expect(selection.getByText('2 × General')).toBeVisible();
  await expect(selection.getByText('1 × VIP')).toBeVisible();
  await expect(selection.getByText('Editar selección')).toBeVisible();
  await expect(summary).toContainText('156,60');
  await page.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(page.locator('app-zone-rows output')).toHaveText(['1', '2']);
  await page.getByRole('button', { name: /3 entradas.*156,60/ }).click();
  await expect(summary).toContainText('156,60');
  await page.keyboard.press('Escape');
  await expect(page.locator('a[href="/events?city=Caracas"]')).toBeVisible();
});

test('organizer edits two tiers, reorders zones and publishes the reviewed event', async ({
  page,
}) => {
  await page.goto('/sell');
  const create = page.getByRole('button', { name: 'Crear evento' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await create.click();
  await expect(page).toHaveURL(/\/sell$/);
  await expect(page.getByRole('button', { name: /Mi cuenta · Comprador/ })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Crear evento' }).click();
  const form = page.locator('app-event-form form');
  await form.getByRole('textbox', { name: 'Título' }).fill('Ensayo en Caracas');
  await form.getByRole('textbox', { name: 'Descripción' }).fill('Evento de prueba del editor.');
  await form.getByRole('combobox', { name: 'Lugar' }).selectOption({ index: 1 });
  await form.getByRole('spinbutton', { name: /Precio/ }).fill('9.50');
  await form.getByRole('button', { name: /Agregar tipo de entrada/ }).click();
  const second = form.getByRole('group', { name: 'Entrada 2' });
  await expect(second.getByRole('textbox', { name: 'Nombre' })).toBeFocused();
  await second.getByRole('textbox', { name: 'Nombre' }).fill('Balcón');
  await second.getByRole('spinbutton', { name: /Precio/ }).fill('15.25');
  await form.getByRole('checkbox', { name: 'Plano por zonas' }).check();
  await form.getByRole('button', { name: 'Acercar al escenario Balcón' }).click();
  const prices = page.locator('#preview app-tier-prices p');
  await expect(prices).toHaveText([
    /Balcón.*16,47 con servicio.*15,25/s,
    /General.*10,26 con servicio.*9,50/s,
  ]);
  await form.getByRole('button', { name: 'Revisar y publicar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('app-tier-prices p')).toHaveText([
    /Balcón.*15,25/s,
    /General.*9,50/s,
  ]);
  await dialog.getByRole('button', { name: 'Publicar evento' }).click();
  await expect(page.getByRole('heading', { name: 'Ensayo en Caracas' })).toBeFocused();
  await page.getByRole('link', { name: 'Ver en cartelera' }).click();
  await expect(page.locator('app-ticket-options article')).toHaveText([
    /Balcón.*16,47/s,
    /General.*10,26/s,
  ]);
  await expect(page.getByRole('button', { name: /Agregar entrada|Favorito:/ })).toHaveCount(0);
});
