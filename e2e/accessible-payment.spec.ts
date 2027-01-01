import { test, expect } from '@playwright/test';

test('keyboard checkout announces the total at the action and focuses a decline before retry', async ({
  page,
}) => {
  await page.goto('/checkout/event-final-temporada?tt-final-general=2');
  const action = page.locator('app-checkout-actions button');
  await expect(action).toHaveAccessibleName(/Continuar al pago\s+USD\s+43,20/);
  const total = page.getByRole('status').filter({ hasText: '2 entradas. Total' });
  await expect(total).toContainText(/2 entradas. Total USD\s+43,20/);
  await expect(page.locator('app-order-summary li')).toContainText(/USD\s+21,60 por entrada/);
  await expect(page.locator('app-order-summary')).toContainText('Servicio incluido');
  await action.press('Enter');
  await expect(page.getByRole('group', { name: 'Método de pago' })).toBeFocused();
  await action.press('Enter');
  const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
  await expect(reference).toBeFocused();
  await reference.pressSequentially('PM-817296');
  await expect(action).toHaveAccessibleName(/Simular pago aprobado\s+USD\s+43,20/);
  await page.getByRole('button', { name: 'Simular pago rechazado' }).press('Enter');
  const message = page.getByRole('alert').filter({ hasText: /Pago rechazado/ });
  await expect(message).toBeFocused();
  await expect(message).toContainText('Revisa la referencia');
  await action.press('Enter');
  await expect(page.getByRole('heading', { name: 'Tus entradas están listas' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(2);
});

test('entering a reference directly keeps the domain with the payment action', async ({ page }) => {
  const original = page.viewportSize()!;
  const sizes =
    original.width < 640
      ? [{ width: 320, height: 680 }, original, { width: 390, height: 844 }]
      : [original];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto('/checkout/event-final-temporada?tt-final-general=2');
    await page.getByRole('textbox', { name: 'Referencia de pago' }).fill('PM-147136');
    const action = page.getByRole('button', { name: /Simular pago aprobado/ });
    const domain = page.locator('#checkout-domain strong');
    await expect(action).toHaveAccessibleDescription(/Verifica que estás en bolexa\.netlify\.app/);
    await expect(domain).toHaveText('bolexa.netlify.app');
    await expect(action).toBeInViewport({ ratio: 1 });
    await expect(domain).toBeInViewport({ ratio: 1 });
    const above = await domain.boundingBox();
    const below = await action.boundingBox();
    expect(above!.y + above!.height).toBeLessThanOrEqual(below!.y);
    expect(
      await domain.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
        );
      }),
    ).toBe(true);
  }
});
