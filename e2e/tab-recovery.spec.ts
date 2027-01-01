import { chooseAccount } from '../scripts/demo-account.mjs';
import { test, expect, type Page } from '@playwright/test';
import { savedState } from './demo-state';
import { snapshotKey } from '../src/app/data-access/mock/demo-storage';

// Simulate a resumed tab whose storage notifications have not arrived yet.
// Keep the actual storage, UI and Web Locks shared by both pages.
async function delayedTab(page: Page, path: string) {
  const tab = await page.context().newPage();
  await tab.addInitScript(() => {
    window.addEventListener('storage', (event) => event.stopImmediatePropagation(), true);
  });
  if (path === '/my-tickets') {
    await tab.goto('/');
    await chooseAccount(tab, /Lucía/);
  }
  await tab.goto(path);
  return tab;
}

const button = (p: Page, name: string | RegExp) => p.getByRole('button', { name });
const ticket = '/my-tickets/ticket-1001';

async function invitation(page: Page) {
  await page.goto(ticket);
  await button(page, 'Transferir entrada').click();
  await page.getByRole('radio', { name: /Lucía Rojas/ }).check();
  await button(page, 'Crear invitación').click();
  await expect(page.getByRole('heading', { name: 'Invitación pendiente' })).toBeVisible();
  await expect
    .poll(
      async () => (await savedState(page)).tickets.find((t) => t.id === 'ticket-1001')?.invitation,
    )
    .toBeTruthy();
  await chooseAccount(page, /Lucía/);
  await expect(button(page, 'Aceptar entrada')).toBeVisible();
}

test('a suspended wallet cannot accept an invitation twice or replace the new QR', async ({
  page,
}) => {
  await invitation(page);
  const late = await delayedTab(page, '/my-tickets');
  await expect(button(late, 'Aceptar entrada')).toBeVisible();
  await button(page, 'Aceptar entrada').click();
  await expect(page.getByText(/Entrada aceptada/)).toBeVisible();
  const pass = async () => (await savedState(page)).tickets.find((t) => t.id === 'ticket-1001')!;
  await expect.poll(async () => (await pass()).userId).toBe('user-lucia');
  const issued = await pass();
  await button(late, 'Aceptar entrada').click();
  await expect(late.getByText(/ya no está disponible|Entrada aceptada/)).toBeVisible();
  await expect(late.getByText(/Entrada aceptada/)).toHaveCount(0);
  expect(await pass()).toEqual(issued);
});

test('saving a profile in an old tab keeps the purchase made while it was suspended', async ({
  page,
}) => {
  const late = await delayedTab(page, '/profile/edit');
  await late.locator('[name="buyer-name"]').fill('Perfil actualizado');
  await page.goto('/checkout/event-final-temporada?tt-final-general=1');
  await button(page, /Usar referencia/).click();
  await button(page, /Simular pago aprobado/).click();
  await expect(page.getByRole('heading', { name: 'Tu entrada está lista' })).toBeVisible();
  const paid = await savedState(page);
  // Some browser processes see an old storage mirror for several reads
  // even after the preceding write lock is released.
  await late.evaluate((key) => {
    const get = Storage.prototype.getItem;
    let remaining = 3;
    Storage.prototype.getItem = function (k) {
      if (this === localStorage && k === key && remaining-- > 0) return null;
      return get.call(this, k);
    };
  }, snapshotKey);
  await button(late, 'Guardar cambios').click();
  await expect(late.getByText(/Cambios guardados/)).toBeVisible();
  const latest = await savedState(late);
  expect(latest.users.find((u) => u.id === 'user-andrea')?.name).toBe('Perfil actualizado');
  expect(latest.orders.map((o) => o.id)).toEqual(paid.orders.map((o) => o.id));
  expect(latest.tickets.map((t) => t.id)).toEqual(paid.tickets.map((t) => t.id));
});

test('a suspended guest cannot undo a check-in by accepting the old invitation', async ({
  page,
}) => {
  await invitation(page);
  const late = await delayedTab(page, '/my-tickets');
  await expect(button(late, 'Aceptar entrada')).toBeVisible();
  const code = (await savedState(page)).tickets.find((t) => t.id === 'ticket-1001')!.qrCode;
  await chooseAccount(page, /Carlos Entrada/);
  await page.waitForURL('**/scan/events');
  await page.goto('/scan/events/event-caracas-music-fest/scanner');
  await page.getByPlaceholder('Ej. BLX-CMF-001-A1').fill(code);
  await button(page, 'Validar código').click();
  await button(page, 'Confirmar ingreso').click();
  await expect(page.getByText('Ingreso registrado', { exact: true }).first()).toBeVisible();
  await button(late, 'Aceptar entrada').click();
  await expect(late.getByText(/sin usar|Entrada aceptada/)).toBeVisible();
  await expect(late.getByText(/Entrada aceptada/)).toHaveCount(0);
  expect(
    (await savedState(page)).checkIns.filter((c) => c.ticketId === 'ticket-1001'),
  ).toHaveLength(1);
});

test('a late seat request cannot replace a valid reservation from another tab', async ({
  page,
}) => {
  const late = await delayedTab(page, '/events/noches-de-stand-up');
  const seat = button(late, 'Fila B, butaca 1');
  await expect(seat).toBeEnabled();
  await page.goto('/checkout/event-noches-stand-up?tt-standup-platea=B1');
  await expect(page.getByRole('timer')).toBeVisible();
  const held = (await savedState(page)).seatHolds;
  expect(held).toHaveLength(1);
  await seat.click();
  await expect(late.getByText(/Una butaca ya no está disponible/).first()).toBeVisible();
  await expect(button(late, 'Fila B, butaca 1, reservada')).toBeDisabled();
  expect((await savedState(page)).seatHolds).toEqual(held);
  await expect(page.getByRole('timer')).toBeVisible();
});

test('a delayed contact save merges independent edits and surfaces a true conflict', async ({
  page,
}) => {
  const late = await delayedTab(page, '/profile/edit');
  const name = (p: Page) => p.locator('[name="buyer-name"]');
  const email = (p: Page) => p.locator('[name="buyer-email"]');
  const save = async (p: Page) => {
    await button(p, 'Guardar cambios').click();
    await expect(p.getByText(/Cambios guardados/)).toBeVisible();
  };
  await name(late).fill('Nombre nuevo');
  await page.goto('/profile/edit');
  await email(page).fill('nuevo@example.com');
  await save(page);
  await save(late);
  await expect(late.getByText('nuevo@example.com')).toBeVisible();
  await late.goto('/profile/edit');
  await name(late).fill('Borrador pendiente');
  await page.goto('/profile/edit');
  await name(page).fill('Cambio confirmado');
  await save(page);
  await button(late, 'Guardar cambios').click();
  await expect(late.getByText(/El mismo dato cambió/)).toBeVisible();
  await button(late, 'Usar el dato guardado').click();
  await expect(name(late)).toHaveValue('Cambio confirmado');
  await expect(email(late)).toHaveValue('nuevo@example.com');
});
