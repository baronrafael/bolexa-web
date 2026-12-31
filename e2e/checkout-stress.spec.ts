import { expect, test, type Page } from '@playwright/test';
import type { MockDatabaseState } from '../src/app/data-access/models';

const seats = '/checkout/event-noches-stand-up?tt-standup-platea=B1';
const general = '/checkout/event-caracas-music-fest?tt-cmf-general=1';
const approve = (page: Page) => page.getByRole('button', { name: /Simular pago aprobado/ });
const reference = (page: Page) => page.getByRole('button', { name: /Usar referencia/ }).click();
const database = (page: Page): Promise<MockDatabaseState> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('bolexa.mock-db.v1')!));

test('expired hold requires renewal, decline preserves the seat for a successful retry', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(seats);
  await reference(page);
  await expect(page.getByRole('timer')).toBeVisible();
  await page.clock.fastForward(601000);
  await expect(page.getByText('Reserva vencida')).toBeVisible();
  await expect(approve(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Volver a reservar' }).click();
  await expect(approve(page)).toBeEnabled();
  const before = await database(page);
  await page.getByRole('button', { name: 'Simular pago rechazado' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Pago rechazado' });
  await expect(alert).toBeFocused();
  await expect(alert).toBeInViewport();
  const failed = await database(page);
  expect(failed.tickets).toEqual(before.tickets);
  expect(failed.seatHolds).toEqual(before.seatHolds);
  expect(failed.orders.at(-1)?.status).toBe('failed');
  await approve(page).click();
  await expect(page.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(1);
  const paid = await database(page);
  expect(paid.tickets).toHaveLength(before.tickets.length + 1);
  expect(paid.tickets.at(-1)?.seat).toBe('B1');
  expect(paid.seatHolds).toHaveLength(0);
});

test('two tabs compete for the last ticket and the loser can return to the event', async ({
  page,
  context,
}) => {
  // Opening a seated checkout persists the demo fixture in this isolated browser context.
  await page.goto(seats);
  await expect(page.getByRole('timer')).toBeVisible();
  const seed = await database(page);
  // This race needs independent buyers. A shared queue pass would stop the second order first.
  seed.events.find((e) => e.id === 'event-caracas-music-fest')!.requiresQueue = false;
  const type = seed.ticketTypes.find((t) => t.id === 'tt-cmf-general')!;
  type.quantityTotal = type.quantitySold + 1;
  await page.evaluate(
    (data) => localStorage.setItem('bolexa.mock-db.v1', JSON.stringify(data)),
    seed,
  );
  const pages = [page, await context.newPage()];
  await Promise.all(
    pages.map(async (tab) => {
      await tab.goto(general);
      await reference(tab);
    }),
  );
  await Promise.all(pages.map((tab) => approve(tab).click()));
  const soldOut = (tab: Page) => tab.getByText(/No quedan suficientes entradas/);
  await Promise.all(
    pages.map((tab) =>
      expect(tab.getByRole('link', { name: /Ver entrada QR/ }).or(soldOut(tab))).toBeVisible(),
    ),
  );
  const confirmations = await Promise.all(
    pages.map((tab) => tab.getByRole('link', { name: /Ver entrada QR/ }).count()),
  );
  expect(confirmations.sort()).toEqual([0, 1]);
  const after = await database(page);
  expect(after.tickets).toHaveLength(seed.tickets.length + 1);
  expect(after.ticketTypes.find((t) => t.id === type.id)?.quantitySold).toBe(type.quantityTotal);
  const loser = (await soldOut(page).isVisible()) ? page : pages[1];
  await expect(soldOut(loser)).toBeVisible();
  await loser.getByRole('link', { name: /Volver al evento/ }).click();
  await expect(loser.getByRole('heading', { level: 1, name: /Caracas Music Fest/ })).toBeVisible();
  await expect(loser.getByRole('button', { name: /General.*Agotadas/ })).toBeDisabled();
});
