import { expect, test } from '@playwright/test';
import { enterSale } from '../scripts/enter-sale.mjs';

const event = '/events/caracas-music-fest?city=Caracas';

test('zone preview, service charges and the original turn survive a mixed purchase and return', async ({
  page,
  hasTouch,
}) => {
  await page.goto(event);
  await enterSale(page);
  const btn = (name: string | RegExp) => page.getByRole('button', { name });
  const clock = page.getByRole('timer');
  const time = await clock.innerText();
  const next = page.getByRole('link', { name: 'Continuar', exact: true });
  const total = page.locator('app-zone-total');
  const rows = page.locator('app-zone-rows output');
  const modal = page.getByRole('dialog');
  await expect(page.locator('.shell-header')).toBeHidden();
  await expect(total).toContainText('0,00');
  await expect(next).not.toHaveAttribute('href');
  await btn(/Precios con el 8/).click();
  await expect(modal).toContainText('2,80');
  await expect(modal).toContainText('6,00');
  await btn('Entendido').click();
  const add = btn('Agregar entrada General');
  if (hasTouch) {
    await add.tap();
    await add.tap();
  } else {
    await add.press('Enter');
    await add.press('Enter');
  }
  await expect(total).toContainText('75,60');
  const expand = btn('Ampliar plano');
  const originalZone = await page.locator('app-zone-plan button.front').boundingBox();
  await expand.press('Enter');
  await expect(modal).toHaveAccessibleName('Plano de zonas');
  const enlarged = await modal.locator('app-zone-plan button.front').boundingBox();
  expect(enlarged!.height).toBeGreaterThan(originalZone!.height);
  expect(enlarged!.width).toBeGreaterThan(originalZone!.width);
  await modal.getByRole('button', { name: /VIP, ver detalles/ }).click();
  await expect(modal).toContainText('81,00');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(expand).toBeFocused();
  const vip = btn(/VIP, ver detalles/);
  if (hasTouch) await vip.tap();
  else await vip.press('Enter');
  await expect(page.getByText('Junto al escenario.')).toBeVisible();
  await expect(rows).toHaveText(['0', '2']);
  await expect(total).toContainText('75,60');
  await expect(page).not.toHaveURL(/tt-cmf-vip/);
  const addVip = btn('Agregar entrada VIP');
  await expect(addVip).toBeInViewport({ ratio: 1 });
  if (hasTouch) await addVip.tap();
  else await addVip.press('Enter');
  await expect(total).toContainText('156,60');
  await total.getByRole('button').click();
  await expect(modal).toContainText('2 × General');
  await expect(modal).toContainText('1 × VIP');
  await expect(modal).toContainText('11,60');
  await btn('Volver a las entradas').click();
  await next.click();
  await expect(page.locator('app-checkout-actions')).toBeVisible();
  await expect(page.locator('app-order-summary')).toContainText('156,60');
  await page.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(rows).toHaveText(['1', '2']);
  await expect(clock).toHaveText(time);
  await expect(page).toHaveURL(/city=Caracas/);
  await page.reload();
  await expect(rows).toHaveText(['1', '2']);
  await expect(total).toContainText('156,60');
  await expect(clock).toHaveText(time);
});

test('zone controls stay reachable with large type, small screens, and after a lost connection', async ({
  page,
  context,
}) => {
  await page.goto(event);
  await enterSale(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('app-zone-plan .layer').first()).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('app-zone-rows .name svg').first()).toHaveCSS(
    'transition-duration',
    '0s',
  );
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await add.click();
  const modal = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Ampliar plano' }).click();
  await expect(modal).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByRole('alert')).toContainText('Sin conexión');
  await expect(modal).toBeHidden();
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await context.setOffline(false);
  await expect(page.locator('main')).not.toHaveAttribute('inert');
  await expect(page.locator('app-zone-total')).toContainText('37,80');
  for (const [width, height] of [
    [320, 680],
    [360, 740],
    [390, 844],
    [430, 932],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const factor of [100, 200]) {
      await page.evaluate((f) => (document.documentElement.style.fontSize = f + '%'), factor);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width + 'px at ' + factor + '%',
      ).toBeLessThanOrEqual(width);
      await expect(page.locator('.shell-header')).toBeHidden();
      await expect(page.locator('.turn').getByText('Demo', { exact: true })).toBeVisible();
      if (factor === 200 && width <= 430)
        await expect(page.locator('app-zone-total')).toHaveCSS('position', 'static');
      if (factor === 100 && width <= 430) {
        const button = await add.boundingBox();
        const bar = await page.locator('app-zone-total').boundingBox();
        expect(button!.y + button!.height).toBeLessThanOrEqual(bar!.y);
      }
    }
  }
});

test('quantity limits and clearing the full basket keep the original filter and turn', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(event + '&tt-cmf-general=99999&tt-cmf-vip=-1');
  await enterSale(page);
  const counts = page.locator('app-zone-rows output');
  const summary = page.locator('app-zone-total');
  await expect(counts.first()).toHaveText('0');
  await expect(page.getByRole('button', { name: 'Agregar entrada General' })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await summary.getByRole('button').click();
  await page.getByRole('button', { name: 'Vaciar selección' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(counts).toHaveText(['0', '0']);
  await expect(page).not.toHaveURL(/tt-cmf-/);
  await expect(page).toHaveURL(/city=Caracas/);
  await expect(page.getByRole('link', { name: 'Continuar', exact: true })).toBeDisabled();
  await page.reload();
  await expect(counts).toHaveText(['0', '0']);
  await expect(page.getByRole('timer')).toBeVisible();
});
