import { expect, test, type Page } from '@playwright/test';

const event = '/events/noches-de-stand-up';
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const go = (page: Page) => page.getByRole('link', { name: 'Continuar', exact: true });
const total = (page: Page) => page.locator('app-zone-total');

test('the same reservation survives a confirmed replacement, reload and checkout with General', async ({
  page,
  hasTouch,
}) => {
  await page.goto(event + '?city=Valencia');
  const dialog = page.getByRole('dialog');
  const clock = page.getByRole('timer');
  const pick = button(page, 'Elegir B3 y B4');
  const original = button(page, 'Fila C, butaca 1');
  await expect(go(page)).not.toHaveAttribute('href');
  await button(page, 'Cómo reservar').click();
  await expect(dialog).toContainText('10 minutos');
  await button(page, 'Entendido').click();
  await button(page, 'Agregar entrada General').click();
  await expect(total(page)).toContainText('19,44');
  await expect(clock).toHaveCount(0);
  if (hasTouch) await original.tap();
  else await original.press('Enter');
  await expect(clock).toBeVisible();
  await expect(total(page)).toContainText('47,52');
  await pick.click();
  await expect(dialog).toHaveAccessibleName('¿Cambiar las butacas?');
  await expect(dialog).toContainText('C1 por B3, B4');
  await button(page, 'Cancelar').click();
  await expect(original).toHaveAttribute('aria-pressed', 'true');
  await pick.press('Enter');
  await button(page, 'Cambiar butacas').click();
  await expect(original).toHaveAttribute('aria-pressed', 'false');
  await expect(total(page)).toContainText('75,60');
  await expect(page).toHaveURL(/tt-standup-platea=B3(%2C|,)B4/);
  await page.reload();
  await expect(page.locator('app-seat-plan button[aria-pressed=true]')).toHaveCount(2);
  await expect(total(page)).toContainText('General × 1');
  await total(page).getByRole('button').click();
  await expect(dialog).toContainText('Platea · B3, B4');
  await expect(dialog).toContainText('5,60');
  await button(page, 'Volver a las entradas').click();
  await go(page).click();
  await expect(page.locator('app-order-summary')).toContainText('75,60');
  await page.getByRole('link', { name: 'Volver al evento' }).click();
  await expect(total(page)).toContainText('75,60');
  await expect(page).toHaveURL(/city=Valencia/);
  await expect(clock).toBeVisible();
});

test('expiry during a change releases only numbered seats and cancels the open suggestion', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(event);
  await button(page, 'Agregar entrada General').click();
  await button(page, 'Fila A, butaca 1').click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.clock.fastForward(360000);
  await button(page, 'Fila A, butaca 2').click();
  await expect(total(page)).toContainText('75,60');
  await expect(page.getByRole('timer')).toHaveText(/^[34]:/);
  await button(page, 'Elegir B3 y B4').click();
  await expect(button(page, 'Cambiar butacas')).toBeVisible();
  await page.clock.fastForward(245000);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAccessibleName('La reserva de butacas venció');
  await expect(dialog).toContainText('General');
  await button(page, 'Volver al plano').click();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.locator('app-seat-plan button[aria-pressed=true]')).toHaveCount(0);
  await expect(total(page)).toContainText('19,44');
  await expect(page).not.toHaveURL(/platea/);
  await go(page).click();
  await expect(page.locator('app-order-summary')).toContainText('19,44');
  await expect(page.locator('app-order-summary')).not.toContainText('Platea');
});

test('a burst of seat changes is ordered and clearing the basket releases every hold', async ({
  page,
  context,
}) => {
  await page.goto(event);
  const row = page.locator('app-seat-plan .row').nth(1);
  await row.locator('button').first().waitFor();
  await row.locator('button').evaluateAll((buttons) => {
    for (const i of [0, 1, 2, 1, 4]) (buttons[i] as HTMLButtonElement).click();
  });
  await expect(total(page)).toContainText('B1, B3, B5');
  await expect(total(page)).toContainText('84,24');
  const other = await context.newPage();
  await other.goto(event);
  await expect(other.locator('app-seat-plan button[aria-label$="reservada"]')).toHaveCount(3);
  await total(page).getByRole('button').click();
  await button(page, 'Vaciar selección').click();
  await expect(total(page)).toContainText('0,00');
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(other.locator('app-seat-plan button:enabled')).toHaveCount(29);
  await expect(go(page)).not.toHaveAttribute('href');
  await other.close();
});

test('six consecutive seats, the partial row and an enlarged interface all remain operable', async ({
  page,
  hasTouch,
}) => {
  if (hasTouch) await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(event);
  await page.getByRole('combobox', { name: 'Personas para sentarse juntas' }).selectOption('6');
  await button(page, /Elegir B1, B2, B3/).click();
  await expect(page.locator('app-seat-plan button[aria-pressed=true]')).toHaveCount(6);
  await expect(total(page)).toContainText('168,48');
  await button(page, 'Agregar entrada General').click();
  await expect(total(page)).toContainText('B1, B2, B3, B4, B5, B6 · General × 1');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  if (hasTouch) {
    const lastRow = await button(page, 'Fila F, butaca 2').boundingBox();
    const dock = await total(page).boundingBox();
    expect(lastRow!.y + lastRow!.height).toBeLessThanOrEqual(dock!.y);
  }
  await button(page, 'Quitar entrada General').click();
  await expect(total(page)).toContainText('168,48');
  const boxes = await page
    .locator('app-seat-plan button')
    .evaluateAll((nodes) => nodes.map((node) => Math.min(node.clientWidth, node.clientHeight)));
  expect(Math.min(...boxes)).toBeGreaterThanOrEqual(44);
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  await page.evaluate(() => document.fonts.ready);
  const last = button(page, 'Fila F, butaca 2');
  await last.click();
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(total(page)).toContainText('196,56');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await go(page).click();
  await expect(page.locator('app-order-summary')).toContainText('F2');
});

test('losing connectivity while inspecting fees blocks checkout and retains the selected seats', async ({
  page,
  context,
}) => {
  await page.goto(event);
  const dialog = page.getByRole('dialog');
  await button(page, 'Elegir B3 y B4').click();
  await expect(total(page)).toContainText('56,16');
  await button(page, /Precios con el 8/).click();
  await expect(dialog).toContainText('2,08 de servicio');
  await context.setOffline(true);
  await expect(page.getByRole('alert')).toContainText('Sin conexión');
  await expect(dialog).toBeHidden();
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await expect(total(page).locator('a')).not.toHaveAttribute('href');
  await context.setOffline(false);
  await expect(page.locator('main')).not.toHaveAttribute('inert');
  await expect(dialog).toBeHidden();
  await expect(total(page)).toContainText('Platea · B3, B4');
  await go(page).click();
  await expect(page.locator('app-order-summary')).toContainText('56,16');
});

test('General and the last row clear the fixed total at common phone sizes', async ({ page }) => {
  await page.goto(event);
  await button(page, 'Elegir B3 y B4').click();
  await expect(total(page)).toContainText('56,16');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [360, 740],
    [390, 844],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    const bar = await total(page).boundingBox();
    for (const target of [
      button(page, 'Fila F, butaca 2'),
      button(page, 'Agregar entrada General'),
    ]) {
      const rect = await target.boundingBox();
      expect(rect!.y + rect!.height, 'bottom edge at ' + width).toBeLessThanOrEqual(bar!.y);
    }
  }
});
