import { chooseAccount } from '../scripts/demo-account.mjs';
import { test, expect, type Page } from '@playwright/test';
import { holdPayments, readState as state, savedState, saveState } from './demo-state';
import { enterSale } from '../scripts/enter-sale.mjs';

const event = 'event-final-temporada';
const checkout = '/checkout/' + event + '?tt-final-general=1';
const tiers = (id = event) => '/organizer/events/' + id + '/ticket-types';
const key = 'bolexa.mock-db.v1';
const orders = async (p: Page, id = event) =>
  (await state(p))?.orders.filter((o) => o.eventId === id) ?? [];
const button = (page: Page, name: RegExp | string) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const approve = (p: Page) => button(p, /Simular pago aprobado/);
const reference = (p: Page) => p.getByRole('textbox', { name: 'Referencia de pago' });
const enter = async (p: Page, ref = 'PM-123889') => {
  await p.goto(checkout);
  await reference(p).fill(ref);
};
const receipt = (p: Page) => p.getByRole('heading', { name: 'Tu entrada está lista' });
async function organizer(page: Page) {
  await page.goto('/');
  await chooseAccount(page, /Producciones Avila/);
  await page.waitForURL('**/organizer/dashboard');
}
const price = (p: Page) => p.getByRole('spinbutton', { name: /Precio/ });
async function edit(p: Page, id = event) {
  await p.goto(tiers(id));
  await button(p, 'Editar General').click();
  await expect(price(p)).toHaveValue(id === event ? '20' : '35');
}
async function save(p: Page) {
  await button(p, 'Guardar cambios').click();
  await expect(p.getByText('Tipo de entrada actualizado')).toBeVisible();
}

for (const queued of [false, true]) {
  test(
    'requires explicit consent to a revised quote ' +
      (queued ? 'after queue admission' : 'in a direct sale'),
    async ({ page, context }) => {
      const id = queued ? 'event-caracas-music-fest' : event;
      if (queued) {
        await page.goto('/checkout/' + id + '?tt-cmf-general=1');
        await enterSale(page);
        await reference(page).fill('CMF-790');
      } else await enter(page);
      const editor = await context.newPage();
      await organizer(editor);
      await edit(editor, id);
      await price(editor).fill(queued ? '50' : '40');
      await save(editor);
      await page.bringToFront();
      const initial = await orders(page, id);
      const old = queued ? '37,80' : '21,60';
      const next = queued ? '54,00' : '43,20';
      await expect(approve(page)).toContainText(old);
      await approve(page).click();
      const change = page.getByRole('alert').filter({ hasText: 'Cambiaron las tarifas' });
      await expect(change).toBeFocused();
      await expect(change).toContainText(old);
      await expect(change).toContainText(next);
      await expect(approve(page)).toHaveCount(0);
      await expect(button(page, 'Enviar a revisión manual')).toBeDisabled();
      expect(await orders(page, id)).toEqual(initial);
      await button(page, /Aceptar nuevo total/).click();
      await expect(approve(page)).toContainText(next);
      await approve(page).click();
      await expect(receipt(page)).toBeVisible();
      expect(await orders(page, id)).toHaveLength(initial.length + 1);
      expect((await orders(page, id)).at(-1)?.total).toBe(queued ? 54 : 43.2);
    },
  );
}

test('back, reload and a fresh checkout with the same reference cannot issue twice', async ({
  page,
}) => {
  await enter(page);
  await approve(page).click();
  await expect(receipt(page)).toBeVisible();
  const first = page.url();
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Ver mi compra', exact: true })).toBeVisible();
  // On Firefox the automation reload can create a fresh history entry after
  // Back. Exercise a browser reload here, then a new direct visit below.
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => location.reload())]);
  await expect(page.getByRole('heading', { name: 'Compra confirmada' })).toBeVisible();
  await expect(approve(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver mi compra', exact: true }).click();
  await expect(page).toHaveURL(first);
  await expect(receipt(page)).toBeVisible();
  await enter(page, ' pm-123889 ');
  await approve(page).click();
  await expect(page.getByRole('alert')).toContainText('referencia ya está registrada');
  const history = await page.context().newPage();
  await history.goto('/my-tickets?vista=compras');
  const purchases = history
    .locator('app-purchase-list a')
    .filter({ hasText: 'Final de Temporada' });
  await expect(purchases).toHaveCount(1);
  await expect(purchases).toHaveAttribute('href', new URL(first).pathname);
  await page.bringToFront();
  await expect(reference(page)).toHaveValue(' pm-123889 ');
  await expect(reference(page)).toHaveAccessibleDescription(/referencia ya está registrada/);
  await expect(reference(page)).toHaveAttribute('aria-invalid', 'true');
  await button(page, /Usar referencia/).click();
  await expect(reference(page)).toHaveValue(/^DEMO-[A-F0-9]{8}$/);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(reference(page)).not.toHaveAttribute('aria-invalid', 'true');
  await approve(page).click();
  await expect(receipt(page)).toBeVisible();
  const second = page.url();
  expect(second).not.toBe(first);
  await history.reload();
  await expect(purchases).toHaveCount(2);
  for (const url of [first, second]) {
    await expect(
      history.locator(`app-purchase-list a[href="${new URL(url).pathname}"]`),
    ).toHaveCount(1);
  }
});

test('a second queue turn allows a new purchase but never reuses the first reference', async ({
  page,
}) => {
  const id = 'event-caracas-music-fest';
  await page.goto('/checkout/' + id + '?tt-cmf-general=1');
  await enterSale(page);
  const before = await orders(page, id);
  await reference(page).fill('CMF-799');
  await approve(page).click();
  await expect(receipt(page)).toBeVisible();
  await page.goBack();
  await button(page, 'Volver a la fila').click();
  await page.locator('[data-phase=lobby]').waitFor();
  await page.clock.setFixedTime(new Date(await page.evaluate(() => Date.now() + 35000)));
  await button(page, 'Entrar a la venta').click();
  await reference(page).fill('CMF-799');
  await approve(page).click();
  await expect(page.getByRole('alert')).toContainText('referencia ya está registrada');
  expect(await orders(page, id)).toHaveLength(before.length + 1);
  await button(page, /Usar referencia/).click();
  await approve(page).click();
  await expect(receipt(page)).toBeVisible();
  expect(await orders(page, id)).toHaveLength(before.length + 2);
});

test('two tabs cannot claim one payment reference', async ({ page, context }) => {
  const tabs = [page, await context.newPage()];
  await Promise.all(tabs.map((p) => enter(p)));
  // Queue both actions before releasing the lock. Sequential clicks alone
  // can mask a stale cross-process storage read on the second tab.
  const gate = await holdPayments(page);
  try {
    await Promise.all(tabs.map((p) => approve(p).click()));
    await expect.poll(gate.pending).toBe(2);
  } finally {
    await gate.release();
  }
  await Promise.all(
    tabs.map((p) =>
      expect(receipt(p).or(p.getByText(/referencia ya está registrada/))).toBeVisible(),
    ),
  );
  expect((await Promise.all(tabs.map((p) => receipt(p).count()))).sort()).toEqual([0, 1]);
  const [order] = await orders(page);
  expect(order?.status).toBe('paid');
  expect(await orders(page)).toHaveLength(1);
  expect((await state(page))?.tickets.filter((t) => t.orderId === order.id)).toHaveLength(1);
});

test('a manual review reserves its reference until a decision', async ({ page, context }) => {
  await enter(page);
  await button(page, 'Enviar a revisión manual').click();
  await page.waitForURL('**/confirmation/*');
  await expect(page.getByText('Pago en revisión', { exact: true })).toBeVisible();
  const other = await context.newPage();
  await enter(other);
  await approve(other).click();
  await expect(other.getByRole('alert')).toContainText('referencia ya está registrada');
  expect((await orders(page)).map((o) => o.status)).toEqual(['manual_review']);
});

for (const { action, disconnected } of [
  { action: 'Seguir aquí', disconnected: true },
  { action: 'Reintentar', disconnected: true },
  { action: 'Reintentar', disconnected: false },
]) {
  test(
    'a failed receipt download never puts the buyer back into payment via ' +
      action +
      (disconnected ? ' offline' : ' on a dropped request'),
    async ({ page, context }) => {
      await enter(page);
      // Warm the simulated payment code, then interrupt only the trip to the receipt.
      await button(page, 'Simular pago rechazado').click();
      await expect(page.getByRole('alert')).toContainText('Pago rechazado');
      // A lost request can precede the browser's offline signal.
      if (disconnected) await context.setOffline(true);
      else await page.route('**/*.js', (route) => route.abort('internetdisconnected'));
      try {
        await approve(page).click();
        await expect(page.getByRole('dialog')).toContainText('abrir el recibo');
        if (action === 'Seguir aquí') {
          await button(page, action).click();
          await expect(approve(page)).toHaveCount(0);
          await expect(page.getByRole('main')).toContainText('Compra confirmada');
          await expect(page.getByRole('main')).not.toContainText('Failed to fetch');
        }
      } finally {
        if (disconnected) await context.setOffline(false);
        else await page.unroute('**/*.js');
      }
      if (action === 'Reintentar') await button(page, action).click();
      else await page.getByRole('link', { name: 'Ver mi compra', exact: true }).click();
      await expect(receipt(page)).toBeVisible();
      expect((await orders(page)).map((o) => o.status)).toEqual(['failed', 'paid']);
    },
  );
}

test('a reload on submit cannot strand a partial order', async ({ page }) => {
  await enter(page);
  // Confirm the intentional reload when the browser protects the in-progress payment.
  page.once('dialog', (d) => d.accept());
  // Interrupt on the first durable order write, independently of the speed of the device.
  await page.evaluate((key) => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      save.call(this, k, v);
      if (k === key && JSON.parse(v).v === 2) location.reload();
    };
  }, key);
  await Promise.all([page.waitForEvent('load'), approve(page).click()]);
  await expect(page.getByRole('main')).toContainText('Compra confirmada');
  await expect(approve(page)).toHaveCount(0);
  expect((await orders(page)).map((o) => o.status)).toEqual(['paid']);
});

test('a cancelled reload during payment keeps one receipt and no second payment button', async ({
  page,
}) => {
  await enter(page);
  const gate = await holdPayments(page);
  try {
    await approve(page).click();
    await expect.poll(gate.pending).toBe(1);
    const stayed = page.waitForEvent('dialog').then(async (d) => {
      const type = d.type();
      await d.dismiss();
      return type;
    });
    await page.evaluate(() => location.reload());
    expect(await stayed).toBe('beforeunload');
  } finally {
    await gate.release();
  }
  await expect(page.getByRole('heading', { name: 'Compra confirmada' })).toBeVisible();
  await expect(approve(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver mi compra' }).click();
  await expect(receipt(page)).toBeVisible();
  expect((await orders(page)).map((o) => o.status)).toEqual(['paid']);
});

test('an older interrupted order is recoverable and cannot be silently replaced', async ({
  page,
}) => {
  await page.goto('/checkout/event-noches-stand-up?tt-standup-platea=B1');
  await expect(page.getByRole('timer')).toBeVisible();
  const db = await savedState(page);
  const createdAt = new Date(Date.now() - 960000).toISOString();
  db.orders.push({
    eventId: event,
    userId: 'user-andrea',
    status: 'pending',
    id: 'order-interrupted',
    currency: 'USD',
    subtotal: 20,
    fees: 1.6,
    total: 21.6,
    createdAt,
    updatedAt: createdAt,
  });
  db.orderItems.push({
    id: 'line-1',
    orderId: 'order-interrupted',
    ticketTypeId: 'tt-final-general',
    unitPrice: 20,
    quantity: 1,
    currency: 'USD',
    createdAt,
  });
  await saveState(page, db);
  await page.goto(checkout);
  await page.getByRole('link', { name: 'Ver mi compra', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Compra interrumpida' })).toBeVisible();
  await button(page, 'Cancelar intento sin pago').click();
  await expect(page.getByRole('heading', { name: 'Orden cancelada' })).toBeVisible();
  expect((await orders(page)).map((o) => o.status)).toEqual(['cancelled']);
  await enter(page);
  await expect(approve(page)).toBeEnabled();
});

test('editing capacity from an old tab keeps a newer price', async ({ page, context }) => {
  await organizer(page);
  const second = await context.newPage();
  await organizer(second);
  await Promise.all([edit(page), edit(second)]);
  await price(page).fill('30');
  await save(page);
  await second.getByRole('spinbutton', { name: /Cantidad total/ }).fill('4850');
  await save(second);
  await second.reload();
  await button(second, 'Editar General').click();
  await expect(price(second)).toHaveValue('30');
  await expect(second.getByRole('spinbutton', { name: /Cantidad total/ })).toHaveValue('4850');
});

for (const cause of ['blocked storage', 'full quota']) {
  test('warns before paying and on the receipt about ' + cause, async ({ page }) => {
    await page.addInitScript((cause) => {
      if (cause === 'full quota') {
        const save = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (this === localStorage) throw new DOMException('Full', 'QuotaExceededError');
          save.call(this, k, v);
        };
        return;
      }
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    }, cause);
    await enter(page);
    const warning = page.getByText(/Este navegador no permite guardar la compra/);
    await expect(warning).toBeVisible();
    await approve(page).click();
    await expect(receipt(page)).toBeVisible();
    await expect(warning).toBeVisible();
    await page.reload();
    await expect(page.getByRole('main')).toContainText('Este navegador bloqueó el almacenamiento');
  });
}

test('invalid domain labels are rejected both on the profile and in checkout', async ({ page }) => {
  const email = page.locator('input[name="buyer-email"]');
  await page.goto('/profile/edit');
  await email.fill('luisa@dominio..com');
  await button(page, /Guardar/)
    .first()
    .click();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await email.fill('luisa+boletos@correo.example.com');
  await button(page, /Guardar/)
    .first()
    .click();
  await page.waitForURL('**/profile');
  await enter(page);
  await expect(email).toHaveValue('luisa+boletos@correo.example.com');
  await email.fill('luisa@dominio..com');
  await button(page, /Completar mis datos/).click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  expect(await orders(page)).toHaveLength(0);
  await email.fill('luisa+boletos@correo.example.com');
  await approve(page).click();
  await expect(receipt(page)).toBeVisible();
});

test('attribution never looks like a lost ticket but missing inventory does', async ({ page }) => {
  await page.goto(checkout + '&utm_source=instagram&utm_medium=social&gclid=example');
  await expect(page.locator('app-order-summary')).toContainText('1 × General');
  await expect(page.getByText(/La disponibilidad cambió/)).toHaveCount(0);
  await expect(button(page, /Continuar al pago/)).toBeVisible();
  await page.goto('/checkout/' + event + '?tt-deleted=1&utm_source=instagram');
  await expect(page.getByText(/La disponibilidad cambió/)).toBeVisible();
  await expect(button(page, /Listo/)).toBeDisabled();
});

test('four simultaneous payments keep distinct purchases and reject a duplicate reference', async ({
  page,
  context,
}) => {
  const references = ['PM-604301', 'pm-604301', 'PM-604302', 'PM-604303'];
  const tabs = [page, ...(await Promise.all(references.slice(1).map(() => context.newPage())))];
  await Promise.all(tabs.map((tab, i) => enter(tab, references[i])));
  const gate = await holdPayments(page);
  try {
    await Promise.all(tabs.map((tab) => approve(tab).click()));
    await expect.poll(gate.pending).toBe(tabs.length);
  } finally {
    await gate.release();
  }
  const duplicate = (tab: Page) => tab.getByText(/referencia ya está registrada/);
  await Promise.all(tabs.map((tab) => expect(receipt(tab).or(duplicate(tab))).toBeVisible()));
  const outcomes = await Promise.all(tabs.map((tab) => receipt(tab).isVisible()));
  expect(outcomes.slice(0, 2).sort()).toEqual([false, true]);
  expect(outcomes.slice(2)).toEqual([true, true]);
  const successful = tabs.filter((_, i) => outcomes[i]);
  const ids = successful.map((tab) => new URL(tab.url()).pathname.split('/').at(-1));
  await Promise.all(
    successful.map(async (tab) => {
      await tab.reload();
      await expect(receipt(tab)).toBeVisible();
    }),
  );
  const saved = await savedState(page);
  const paid = saved.orders.filter((order) => order.eventId === event);
  expect(paid.map((order) => order.id).sort()).toEqual(ids.sort());
  expect(paid.map((order) => order.paymentReference?.toUpperCase()).sort()).toEqual([
    'PM-604301',
    'PM-604302',
    'PM-604303',
  ]);
  const issued = saved.tickets.filter((ticket) => ticket.eventId === event);
  expect(issued.map((ticket) => ticket.orderId).sort()).toEqual(ids);
  expect(new Set(issued.map((ticket) => ticket.qrCode)).size).toBe(3);
});
