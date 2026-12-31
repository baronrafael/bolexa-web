import { test, expect } from '@playwright/test';

test('keyboard checkout announces the total at the action and focuses a decline before retry', async ({
  page,
}) => {
  await page.goto('/checkout/event-final-temporada?tt-final-general=2');
  const action = page.locator('app-checkout-actions button');
  await expect(action).toHaveAccessibleName(/Continuar al pago\s+USD\s+43,20/);
  const total = page.getByRole('status').filter({ hasText: '2 entradas. Total' });
  await expect(total).toContainText(/2 entradas. Total USD\s+43,20/);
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
