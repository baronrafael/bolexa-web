import { expect, test, type Page } from '@playwright/test';
import { readState, savedState } from './demo-state';

const checkout = '/checkout/event-final-temporada?tt-final-general=2';
const approve = (page: Page) => page.getByRole('button', { name: /Simular pago aprobado/ });
const receipt = (page: Page) => page.getByRole('heading', { name: 'Tus entradas están listas' });
const prepare = async (page: Page) => {
  await page.goto(checkout);
  await page.getByRole('textbox', { name: 'Referencia de pago' }).fill('PM-490112');
  await expect(approve(page)).toBeEnabled();
};

async function holdPayments(controller: Page) {
  const release = await controller.evaluateHandle(
    () =>
      new Promise<() => void>((resolve) => {
        void navigator.locks.request('bolexa-demo-inventory', () => new Promise<void>(resolve));
      }),
  );
  const pending = () =>
    controller.evaluate(
      async () =>
        (await navigator.locks.query()).pending?.filter(
          (lock) => lock.name === 'bolexa-demo-inventory',
        ).length,
    );
  return {
    pending,
    release: async () => {
      await release.evaluate((unlock) => unlock());
      await release.dispose();
    },
  };
}

async function expectSinglePayment(page: Page) {
  await expect(receipt(page)).toBeVisible();
  const tickets = page.getByRole('link', { name: /Ver entrada QR/ });
  await expect(tickets).toHaveCount(2);
  const state = await savedState(page);
  const orders = state.orders.filter((order) => order.eventId === 'event-final-temporada');
  expect(orders.map((order) => order.status)).toEqual(['paid']);
  const issued = state.tickets.filter((ticket) => ticket.orderId === orders[0].id);
  expect(issued).toHaveLength(2);
  expect(new Set(issued.map((ticket) => ticket.qrCode)).size).toBe(2);
  return orders[0].id;
}

test('a burst of clicks and repeated form submissions commits just one payment', async ({
  page,
}) => {
  await prepare(page);
  const gate = await holdPayments(page);
  try {
    await approve(page).evaluate((node: HTMLButtonElement) => {
      const form = node.closest('form')!;
      for (let tap = 0; tap < 12; tap++) {
        node.click();
        form.requestSubmit();
      }
    });
    await expect.poll(gate.pending).toBe(1);
    await expect(page.locator('form.checkout-layout')).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByRole('button', { name: 'Enviar a revisión manual' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Simular pago rechazado' })).toBeDisabled();
    await page.keyboard.press('Enter');
    expect(await gate.pending()).toBe(1);
  } finally {
    await gate.release();
  }
  const id = await expectSinglePayment(page);
  await page.reload();
  expect(await expectSinglePayment(page)).toBe(id);
});

test('closing a waiting tab cancels its pending request and allows one clean retry', async ({
  page,
  context,
}) => {
  await page.goto('/profile');
  const interrupted = await context.newPage();
  await prepare(interrupted);
  const gate = await holdPayments(page);
  try {
    await approve(interrupted).click();
    await expect.poll(gate.pending).toBe(1);
    await interrupted.close();
    await expect.poll(gate.pending).toBe(0);
  } finally {
    await gate.release();
  }
  expect(
    (await readState(page))?.orders.filter((o) => o.eventId === 'event-final-temporada') ?? [],
  ).toEqual([]);
  await prepare(page);
  await approve(page).click();
  await expectSinglePayment(page);
});
