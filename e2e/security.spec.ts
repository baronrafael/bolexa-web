import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
});

test('stores a domain without visiting it and keeps the incident timeline in its original profile', async ({
  page,
}) => {
  const domain = 'bolexa.netlify.app.ejemplo.test';
  const main = page.locator('main');
  const button = (name: string) => page.getByRole('button', { name });
  const requests: string[] = [];
  await page.route('**/*.ejemplo.test/**', (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto('/profile');
  await page.getByRole('link', { name: 'Centro de seguridad' }).click();
  await page.getByRole('link', { name: 'Denunciar página' }).click();
  const address = page.getByLabel('Dirección sospechosa');
  await address.fill('https://user:secret@ejemplo.test');
  await button('Guardar denuncia').click();
  await expect(address).toBeFocused();
  await address.fill('https://' + domain + '/venta?clave=secreto#privado');
  await expect(main).toContainText('Dominio diferente');
  await page.locator('#source').selectOption('message');
  await page.getByLabel('Pagué o compartí datos de pago').check();
  await button('Guardar denuncia').click();
  await page.waitForURL('**/security/incidents/*');
  const url = page.url();
  await expect(main).toContainText(domain);
  await expect(main).not.toContainText(/secreto|privado/);
  await expect(main.locator('a[href*="ejemplo.test"]')).toHaveCount(0);
  await expect(main).toContainText('Contacta cuanto antes al banco');
  await button('Iniciar revisión').click();
  await page.getByText('Añadir información', { exact: true }).click();
  await page.getByLabel('Nota de prueba').fill('Hablé con mi banco');
  await button('Guardar nota').click();
  await expect(page.locator('app-activity-timeline')).toContainText('Hablé con mi banco');
  await page.locator('#resolution').selectOption('reported');
  await button('Marcar como resuelta').click();
  await expect(page.getByRole('heading', { name: 'Caso resuelto' })).toBeVisible();
  await page.reload();
  await expect(main).toContainText('Lo reporté por otro canal');
  await button('Reabrir incidencia').click();
  await expect(button('Iniciar revisión')).toBeVisible();
  await page.getByRole('link', { name: /Centro de seguridad/ }).click();
  await expect(main).toContainText('1 caso pendiente');
  await page.getByRole('link', { name: 'Denunciar página' }).click();
  await address.fill(domain);
  await expect(button('Guardar denuncia')).toBeDisabled();
  await page.getByRole('link', { name: /Ver denuncia/ }).click();
  await expect(page).toHaveURL(url);
  await page.getByRole('button', { name: /Comprador/ }).click();
  await page.getByRole('menuitemradio', { name: /Lucía/ }).click();
  await page.waitForURL('**/events');
  await page.goto(url);
  await expect(main).toContainText('Caso no disponible');
  await expect(main).not.toContainText(domain);
  expect(requests).toEqual([]);
});

test('renews a compromised ticket from its incident and keeps its ownership history', async ({
  page,
}) => {
  const code = async () => {
    await page.getByText('Ver código manual').click();
    return page.locator('details p.select-all').innerText();
  };
  await page.goto('/my-tickets/ticket-1001');
  const old = await code();
  await page.getByRole('link', { name: /Informar un problema/ }).click();
  await expect(page.locator('#reference')).toHaveValue('ticket-1001');
  await page.locator('#description').fill(old);
  await page.getByRole('button', { name: 'Crear incidencia' }).click();
  await expect(page.locator('#description')).toBeFocused();
  await page.locator('#description').fill('Compartí una captura por error');
  await page.getByRole('button', { name: 'Crear incidencia' }).click();
  await page.getByRole('button', { name: 'Iniciar revisión' }).click();
  await page.getByText('Renovar el QR', { exact: true }).click();
  await page.getByRole('button', { name: 'Generar un QR nuevo' }).click();
  await expect(page.locator('app-activity-timeline')).toContainText('QR renovado');
  await expect(page.getByRole('button', { name: 'Generar un QR nuevo' })).toBeHidden();
  await expect(page.locator('main')).not.toContainText('inicia la revisión');
  await page.getByRole('link', { name: /Ver mi entrada/ }).click();
  expect(await code()).not.toEqual(old);
  await page.getByRole('link', { name: /Historial de titularidad/ }).click();
  await expect(page.locator('app-activity-timeline')).toContainText(
    'Recibiste la entrada original',
  );
  await expect(page.locator('app-activity-timeline li')).toHaveCount(1);
  await expect(page.locator('main')).not.toContainText(old);
});

test('links payment and resale issues to the relevant purchase or ticket', async ({ page }) => {
  await page.goto('/checkout/event-caracas-music-fest/confirmation/order-1001');
  await page.getByRole('link', { name: /Informar un problema con la compra/ }).click();
  await expect(page.locator('#kind')).toHaveValue('payment');
  await expect(page.locator('#reference')).toHaveValue('order-1001');
  await page.locator('#description').fill('No reconozco esta operación');
  await page.getByRole('button', { name: 'Crear incidencia' }).click();
  await page.getByRole('link', { name: /Ver orden order-1001/ }).click();
  await expect(page).toHaveURL(/confirmation\/order-1001$/);
  await page.goto('/resale?ticket=ticket-1001');
  await page.getByRole('link', { name: /Informar un problema de reventa/ }).click();
  await expect(page.locator('#kind')).toHaveValue('resale');
  await expect(page.locator('#reference')).toHaveValue('ticket-1001');
});
