import { expect, test } from '@playwright/test';
import { readState, savedState } from './demo-state';

const event = '/events/caracas-music-fest';

test('the event shows both final prices above the queue action, without a horizontal scroll', async ({
  page,
}, info) => {
  const small = info.project.name.endsWith('mobile');
  await page.goto(event);
  await expect(page.locator('[data-phase=welcome]')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const sizes = small
    ? [
        [320, 650],
        [360, 740],
        [390, 844],
        [430, 932],
      ]
    : [
        [768, 1024],
        [1024, 768],
        [1440, 900],
      ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('button', { name: 'Unirme a la fila' })).toBeInViewport({
      ratio: 1,
    });
    await expect(page.locator('.gate .hint')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const price of ['37,80', '81,00']) {
      const amount = page.locator('.tier strong').filter({ hasText: price });
      await expect(amount).toBeVisible();
      expect(
        await amount.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return el.contains(
            document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
          );
        }),
      ).toBe(true);
    }
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (small) {
    // A fixed purchase bar must not take over the viewport with enlarged text.
    const gate = page.locator('.gate');
    await expect(gate).toHaveCSS('position', 'static');
    await gate.scrollIntoViewIfNeeded();
    await expect(gate.getByRole('button', { name: 'Unirme a la fila' })).toBeInViewport();
  }
});

test('inspecting zones and fees cannot join the line, hold tickets or share checkout parameters', async ({
  page,
}) => {
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=2&from=private');
  const modal = page.getByRole('dialog');
  const zones = page.getByRole('button', { name: 'Ver zonas' });
  await zones.press('Enter');
  await expect(modal).toHaveAccessibleName('Zonas del evento');
  const vip = modal.getByRole('button', { name: /VIP/ });
  await vip.click();
  await expect(vip).toHaveAttribute('aria-pressed', 'true');
  await expect(modal.getByRole('status')).toContainText('barra dedicada');
  await page.keyboard.press('Escape');
  await expect(zones).toBeFocused();
  await page.getByRole('button', { name: /Precios con el/ }).click();
  await expect(modal).toContainText('2,80');
  await expect(modal).toContainText('6,00');
  await modal.getByRole('button', { name: 'Entendido' }).click();
  await page.getByRole('button', { name: 'Compartir el evento' }).click();
  await expect(modal.getByRole('textbox')).toHaveValue('https://bolexa.netlify.app' + event);
  await page.keyboard.press('Escape');
  await expect(page.locator('.gate')).toHaveAttribute('data-phase', 'welcome');
  await expect(page.locator('app-checkout-page, app-ticket-options, app-zone-rows')).toHaveCount(0);
  expect(await readState(page)).toBeNull();
});

test('the queue advances while the event is visible and announces a turn over an open guide', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(event);
  await page.getByRole('button', { name: 'Cómo funciona' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('10 minutos');
  await dialog.getByRole('button', { name: 'Entendido' }).click();
  await page.getByRole('button', { name: 'Unirme a la fila' }).click();
  await dialog.getByRole('button', { name: 'Seguir viendo el evento' }).click();
  await page.clock.fastForward(12500);
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Ver mi puesto' }).click();
  await expect(dialog.getByRole('progressbar')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ver zonas' }).click();
  await expect(dialog).toHaveAccessibleName('Zonas del evento');
  await page.clock.fastForward(23000);
  await expect(dialog).toHaveAccessibleName('¡Es tu turno!');
  await expect(dialog.getByRole('button', { name: 'Entrar a la venta' })).toBeVisible();
  const state = await savedState(page);
  expect(state.queueEntries).toHaveLength(1);
  expect(state.queuePasses ?? []).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Entrar a la venta' }).click();
  await expect(page.locator('app-zone-rows')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});
