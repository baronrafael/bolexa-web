import { expect, test, type Page } from '@playwright/test';

const reference = (page: Page) => page.getByRole('textbox', { name: 'Referencia de pago' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const general = 'event-final-temporada';
const seated = 'event-noches-stand-up';
const path = (id: string) => '/organizer/events/' + id + '/orders';
async function requestReview(page: Page, seat = false) {
  await page.goto(
    seat
      ? '/checkout/' + seated + '?tt-standup-platea=B1'
      : '/checkout/' + general + '?tt-final-general=1',
  );
  await reference(page).fill('PM-701193');
  if (seat) await expect(page.getByText(/La revisión manual no amplía/)).toBeVisible();
  await button(page, 'Enviar a revisión manual').click();
  await expect(page.getByRole('heading', { name: 'Recibimos tu orden' })).toBeVisible();
}
async function openOrders(page: Page, id: string) {
  await page.goto('/');
  await page
    .getByRole('button', { name: /Comprador/ })
    .first()
    .click();
  await page.getByRole('menuitemradio', { name: /Producciones Avila/ }).click();
  await page.waitForURL('**/organizer/dashboard');
  await page.goto(path(id));
  await expect(button(page, 'Aprobar pago')).toBeVisible();
}

for (const approved of [true, false]) {
  test(
    'a competing ' +
      (approved ? 'approval' : 'rejection') +
      ' closes the stale decision and states the saved outcome',
    async ({ page, context }) => {
      await requestReview(page);
      const fresh = await context.newPage();
      await openOrders(fresh, general);
      const stale = await context.newPage();
      await stale.goto(path(general));
      await button(stale, approved ? 'Rechazar' : 'Aprobar pago').click();
      await expect(stale.getByRole('dialog')).toBeVisible();
      await button(fresh, approved ? 'Aprobar pago' : 'Rechazar').click();
      await button(fresh, approved ? 'Confirmar aprobación' : 'Confirmar rechazo').click();
      await expect(stale.getByRole('dialog')).toHaveCount(0);
      await expect(stale.getByText('La orden cambió', { exact: true })).toBeVisible();
      const row = stale.locator('app-organizer-order-list-item');
      await expect(row).toContainText(approved ? 'Pagado' : 'Cancelado');
      await expect(row).toContainText(approved ? '1 de 1 emitida' : '0 de 1 emitida');
      await expect(button(stale, 'Aprobar pago')).toHaveCount(0);
      await expect(
        page.getByRole('heading', { name: approved ? 'Tu entrada está lista' : 'Orden cancelada' }),
      ).toBeVisible();
    },
  );
}

test('an expired seat cannot be approved, and a payment check never issues another ticket', async ({
  page,
  context,
}) => {
  await page.clock.install();
  await requestReview(page, true);
  const org = await context.newPage();
  await openOrders(org, seated);
  await button(org, 'Aprobar pago').click();
  await expect(org.getByRole('dialog')).toBeVisible();
  await page.clock.fastForward(11 * 60000);
  await expect(page.getByRole('heading', { name: 'La reserva venció' })).toBeVisible();
  await expect(page.getByText(/No vuelvas a pagar/)).toBeVisible();
  await expect(org.getByRole('dialog')).toHaveCount(0);
  await expect(button(org, 'Aprobar pago')).toHaveCount(0);
  await expect(button(org, 'Cerrar revisión')).toBeVisible();
  await org.reload();
  await expect(button(org, 'Cerrar revisión')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/');
  await other
    .getByRole('button', { name: /Organizador/ })
    .first()
    .click();
  await other.getByRole('menuitemradio', { name: /Lucía/ }).click();
  await other.waitForURL('**/events');
  await other.goto('/checkout/' + seated + '?tt-standup-platea=B1');
  await reference(other).fill('PM-111002');
  await other.getByRole('button', { name: /Simular pago aprobado/ }).click();
  await expect(other.getByRole('heading', { name: 'Tu entrada está lista' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'La reserva venció' })).toBeVisible();
  await button(org, 'Cerrar revisión').click();
  await button(org, 'Confirmar cierre').click();
  await expect(page.getByRole('heading', { name: 'Orden cancelada' })).toBeVisible();
  await expect(
    org.locator('app-organizer-order-list-item').filter({ hasText: '1 de 1 emitida' }),
  ).toHaveCount(1);
  await expect(button(org, 'Cerrar revisión')).toHaveCount(0);
});

test('the profile keeps local edits and asks about conflicting changes', async ({
  page,
  context,
}) => {
  await page.goto('/profile/edit');
  const name = page.locator('[name=buyer-name]'),
    email = page.locator('[name=buyer-email]');
  await name.fill('Julieta Prueba');
  await email.fill('julieta@example.com');
  const other = await context.newPage();
  await other.goto('/profile');
  await other.getByRole('switch', { name: /Autocompletar mis datos/ }).uncheck();
  await expect(other.getByText('Autocompletado desactivado.', { exact: true })).toBeVisible();
  await other.goto('/profile/edit');
  await other.locator('[name=buyer-name]').fill('Ana Prueba');
  await button(other, 'Guardar cambios').click();
  await expect(page.getByText(/El mismo dato cambió/)).toBeVisible();
  await expect(name).toHaveValue('Julieta Prueba');
  await expect(button(page, 'Guardar cambios')).toBeDisabled();
  await button(page, 'Usar el dato guardado').click();
  await expect(name).toHaveValue('Ana Prueba');
  await expect(email).toHaveValue('julieta@example.com');
  await button(page, 'Guardar cambios').click();
  await page.waitForURL('**/profile');
  await expect(page.getByRole('switch', { name: /Autocompletar mis datos/ })).not.toBeChecked();
  await expect(page.getByText('julieta@example.com')).toBeVisible();
});

test('the wallet includes the QR viewer on first visit even if signal drops before tapping', async ({
  page,
  context,
}) => {
  await page.goto('/my-tickets');
  const first = page.locator('a[href*="ticket-1001"]').first();
  await expect(first).toBeVisible();
  await context.setOffline(true);
  try {
    await first.click();
    await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
    await expect(page.locator('#load-title')).toHaveCount(0);
    await button(page, 'Ampliar QR').click();
    await page.getByRole('dialog').getByRole('link', { name: 'Entrada siguiente' }).click();
    await expect(page.getByRole('dialog')).toContainText('2 de 2');
  } finally {
    await context.setOffline(false);
  }
});
