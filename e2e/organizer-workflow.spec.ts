import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const event = '/organizer/events/event-caracas-music-fest';
const orders = 'app-organizer-order-list-item';
const attendees = 'app-organizer-attendee-list-item';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem('bolexa.current-user-id.v1', 'user-producciones-avila'),
  );
});

async function exportCsv(page: Page) {
  const result = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const file = await result;
  return readFile(await file.path(), 'utf8');
}

test('payment filters, exports and links between orders and their tickets stay in sync', async ({
  page,
}) => {
  await page.goto(event + '/orders');
  await expect(page.locator(orders)).toHaveCount(2);
  const filters = page.getByRole('button', { name: /Filtros/ });
  await filters.click();
  await page.getByLabel('Método de pago').selectOption('pago_movil');
  await filters.click();
  await expect(page.locator(orders)).toHaveCount(1);
  await page.getByRole('searchbox').fill('PM-483920');
  await page.locator(orders + ' summary').click();
  await expect(page.locator(orders + ' dl')).toContainText('PM-483920');
  await expect(page.locator(orders + ' dl')).toContainText('5,60');
  expect(page.url()).not.toContain('483920');
  const sales = await exportCsv(page);
  expect(sales.split('\r\n')).toHaveLength(2);
  expect(sales).toContain('Pago móvil');
  expect(sales).not.toMatch(/@|Andrea|PM-483920|order-10|Comprador|Correo|Referencia/);
  await page.locator(orders + ' a').click();
  await expect(page).toHaveURL(event + '/attendees?order=order-1001');
  await expect(page.locator(attendees)).toHaveCount(2);
  const people = await exportCsv(page);
  expect(people.split('\r\n')).toHaveLength(3);
  expect(people).toContain('General');
  expect(people).not.toMatch(/BLX-|ticket-10|order-10|@|Andrea|holder_name|holder_email/);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.locator(attendees)).toHaveCount(3);
  await expect(page).toHaveURL(event + '/attendees');
  await expect(page.locator('app-attendees')).not.toContainText('BLX-');
  await page.locator(attendees).filter({ hasText: 'ticket-1003' }).getByRole('link').click();
  await expect(page.locator(orders)).toHaveCount(1);
  await expect(page.locator(orders)).toContainText('order-1002');
});

test('reports include both boundary days and withhold invalid totals and exports', async ({
  page,
}) => {
  await page.goto(event + '/reports');
  const dates = page.getByRole('button', { name: /Filtrar fechas/ });
  const totals = page.locator('.totals');
  await expect(totals).toContainText('145,00');
  await dates.click();
  await page.getByLabel('Desde').fill('2026-06-15');
  await page.getByLabel('Hasta').fill('2026-06-15');
  await expect(totals).toContainText('70,00');
  await dates.click();
  await expect(dates).toContainText('15');
  await expect(page.getByLabel('Hasta')).toBeHidden();
  await dates.click();
  await page.getByLabel('Desde').fill('2026-06-16');
  await expect(page.getByText(/La fecha final/)).toBeVisible();
  await expect(totals).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Exportar CSV' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Limpiar fechas' }).click();
  await expect(totals).toContainText('145,00');
});

test('protects an edited price when switching tiers or events, then saves the total', async ({
  page,
}) => {
  await page.goto(event + '/ticket-types');
  await page.getByRole('button', { name: 'Editar General' }).click();
  const price = page.getByRole('spinbutton', { name: 'Precio base' });
  await price.fill('39.50');
  await expect(page.locator('app-ticket-types form')).toContainText('42,66');
  const chooser = page.getByRole('combobox', { name: 'Gestionar evento' });
  const dismiss = async (action: () => Promise<unknown>) => {
    const pending = page.waitForEvent('dialog', { timeout: 4000 }).then(async (dialog) => {
      await dialog.dismiss();
      return dialog.message();
    });
    await action();
    expect(await pending).toContain('sin guardar');
    await expect(price).toHaveJSProperty('valueAsNumber', 39.5);
  };
  await dismiss(() => page.getByRole('button', { name: 'Editar VIP' }).click());
  await dismiss(() => chooser.selectOption('event-noches-stand-up'));
  await expect(chooser).toHaveValue('event-caracas-music-fest');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  const general = page.locator('app-ticket-types .tier').filter({ hasText: 'General' });
  await expect(general).toContainText('42,66');
  await page.reload();
  await expect(general).toContainText('39,50');
});

test('event editor checks capacity, shows the total and preserves a draft', async ({ page }) => {
  await page.goto('/organizer/events/new');
  const title = page.getByRole('textbox', { name: 'Título' });
  await title.fill('Encuentro en Caracas');
  const nav = page.getByRole('navigation', { name: 'Secciones del editor' });
  const jump = async (name: string) => {
    if (page.viewportSize()!.width >= 1024) return;
    const action = nav.getByRole('button', { name });
    await action.click();
    await expect(action).toHaveAttribute('aria-current', 'location');
  };
  await jump('Horario');
  await page.getByRole('combobox', { name: 'Lugar' }).selectOption({ index: 1 });
  await jump('Entradas');
  const price = page.getByRole('spinbutton', { name: /Precio base/ });
  await price.fill('19.95');
  await expect(page.locator('.buyer')).toContainText('21,55');
  const quantity = page.getByRole('spinbutton', { name: 'Cupos totales' });
  await quantity.fill('20000');
  await expect(page.locator('.allocation')).toContainText('Reduce la cantidad');
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.locator('#inventory-error')).toBeVisible();
  await quantity.fill('100');
  await expect(page.locator('.allocation')).not.toContainText('Reduce la cantidad');
  await jump('Vista previa');
  await expect(page.locator('app-event-preview')).toContainText('21,55');
  await jump('Datos');
  if (await nav.isVisible()) await expect(title).toBeInViewport();
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByText('Borrador guardado')).toBeVisible();
  await page.getByRole('link', { name: 'Continuar edición' }).click();
  await expect(title).toHaveValue('Encuentro en Caracas');
  await expect(price).toHaveValue('19.95');
  await expect(quantity).toHaveValue('100');
});

test('event sections and filters remain usable with enlarged text and keyboard navigation', async ({
  page,
  isMobile,
}) => {
  if (isMobile && page.viewportSize()!.width < 500)
    await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(event + '/orders');
  await expect(page.locator(orders)).toHaveCount(2);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  const fits = () =>
    expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(0);
  const menu = page.getByRole('button', { name: 'Secciones', exact: true });
  const nav = page.getByRole('navigation', { name: 'Secciones del evento' });
  await menu.click();
  await expect(nav.getByRole('link')).toHaveCount(6);
  await fits();
  await nav.getByRole('link', { name: 'Reportes' }).press('Escape');
  await expect(menu).toBeFocused();
  await expect(nav).toBeHidden();
  const filters = page.getByRole('button', { name: /^Filtros/ });
  await filters.click();
  const method = page.getByLabel('Método de pago');
  await method.selectOption('zelle');
  await fits();
  await method.press('Escape');
  await expect(filters).toBeFocused();
  await expect(method).toBeHidden();
  await expect(page.locator(orders)).toHaveCount(1);
  await page.locator(orders + ' summary').click();
  await fits();
  await menu.click();
  await nav.getByRole('link', { name: 'Reportes' }).click();
  await expect(page.locator('.totals')).toContainText('145,00');
  await fits();
});
