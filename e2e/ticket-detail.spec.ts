import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/my-tickets/ticket-1001');
  await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
});

test('shows each QR in the open viewer and hides the previous manual code', async ({ page }) => {
  const zoom = page.getByRole('button', { name: 'Ampliar QR' });
  const dialog = page.getByRole('dialog', { name: 'Código de acceso' });
  const large = dialog.getByAltText('Código QR ampliado');
  const image = page.getByAltText('Código QR de tu entrada');
  const first = await image.getAttribute('src');
  const manual = page.locator('details p.select-all');
  await page.getByText('Ver código manual').click();
  await expect(manual).toBeVisible();
  await zoom.press('Enter');
  await expect(large).toHaveAttribute('src', first!);
  await expect(dialog.getByRole('link', { name: 'Entrada anterior' })).toBeDisabled();
  await dialog.getByRole('link', { name: 'Entrada siguiente' }).press('Enter');
  await expect(page).toHaveURL(/ticket-1002$/);
  await expect(dialog).toContainText('2 de 2');
  await expect(large).not.toHaveAttribute('src', first!);
  await expect(large).toHaveAttribute('src', (await image.getAttribute('src'))!);
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
  await expect(manual).toHaveCount(0);
  await zoom.click();
  await dialog.getByRole('link', { name: 'Entrada anterior' }).click();
  await expect(large).toHaveAttribute('src', first!);
  await dialog.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/ticket-1001$/);
});

test('confirms the recipient for the chosen pass and preserves its QR when cancelled', async ({
  page,
}) => {
  const transfer = page.getByRole('button', { name: 'Transferir entrada' });
  const dialog = page.getByRole('dialog', { name: 'Invitación gratuita' });
  const lucia = dialog.getByRole('radio', { name: /Lucía Rojas.*lucia.rojas@example.com/ });
  const invite = dialog.getByRole('button', { name: 'Crear invitación' });
  const resale = page.getByRole('link', { name: 'Revender entrada' });
  await transfer.click();
  await expect(invite).toBeDisabled();
  await lucia.check();
  await page.keyboard.press('Escape');
  await expect(transfer).toBeFocused();
  await page.getByRole('link', { name: 'Entrada siguiente' }).click();
  await expect(page).toHaveURL(/ticket-1002$/);
  const image = page.getByAltText('Código QR de tu entrada');
  const qr = await image.getAttribute('src');
  await transfer.click();
  await expect(dialog).toContainText('2 de 2');
  await expect(lucia).not.toBeChecked();
  await expect(invite).toBeDisabled();
  await lucia.check();
  await invite.click();
  await expect(page.getByRole('heading', { name: 'Invitación pendiente' })).toBeFocused();
  await expect(resale).toHaveCount(0);
  await expect(image).toHaveAttribute('src', qr!);
  await page.getByRole('button', { name: 'Cancelar invitación' }).click();
  await expect(page.getByText(/Invitación cancelada/)).toBeVisible();
  await expect(transfer).toBeFocused();
  await expect(image).toHaveAttribute('src', qr!);
  await expect(resale).toBeVisible();
});

test('only shows an empty wallet after the last invitation is declined', async ({ page }) => {
  await page.getByRole('button', { name: 'Transferir entrada' }).click();
  await page.getByRole('radio', { name: /Lucía Rojas/ }).check();
  await page.getByRole('button', { name: 'Crear invitación' }).click();
  await expect(page.getByRole('heading', { name: 'Invitación pendiente' })).toBeVisible();
  await page.getByRole('button', { name: /Comprador/ }).click();
  await page.getByRole('menuitemradio', { name: /Lucía/ }).click();
  const empty = page.getByText('No tienes entradas activas');
  await expect(page.getByRole('navigation', { name: 'Secciones de mis entradas' })).toBeVisible();
  await expect(empty).toHaveCount(0);
  await page.getByRole('button', { name: 'Rechazar' }).click();
  await expect(page.getByText('Invitación rechazada.')).toBeVisible();
  await expect(empty).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver mi entrada' })).toHaveCount(0);
});

test('keeps the QR clear of navigation and fits both dialogs with enlarged text', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name.endsWith('mobile');
  if (mobile) await page.setViewportSize({ width: 320, height: 680 });
  await page.evaluate(() => document.fonts.ready);
  const qr = page.getByAltText('Código QR de tu entrada');
  await expect(qr).toBeInViewport({ ratio: 1 });
  expect(
    await qr.evaluate((img) => {
      const box = img.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.bottom - 3) === img;
    }),
  ).toBe(true);
  await page.addStyleTag({ content: 'html {font-size:200% !important}' });
  const dialog = page.getByRole('dialog');
  for (const name of ['Ampliar QR', 'Transferir entrada']) {
    await page.getByRole('button', { name }).click();
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  if (mobile) {
    await page.setViewportSize({ width: 740, height: 360 });
    await page.getByRole('button', { name: 'Ampliar QR' }).click();
    await expect(dialog.getByAltText('Código QR ampliado')).toBeInViewport({ ratio: 1 });
  }
});
