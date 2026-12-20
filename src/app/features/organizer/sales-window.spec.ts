import { salesWindow, salesBreakdown } from './sales-window';
import { PaidSale } from '../../data-access/models';
it('includes the first Venezuelan midnight and excludes the following day', () => {
  const matches = salesWindow('7', Date.parse('2027-01-08T02:00:00Z'));
  expect(matches('2027-01-01T03:59:59Z')).toBe(false);
  expect(matches('2027-01-01T04:00:00Z')).toBe(true);
  expect(matches('2027-01-08T04:00:00Z')).toBe(false);
});
it('separates currencies, ranks events and includes free tickets without dividing by zero', () => {
  const sale: PaidSale = {
    eventId: 'A',
    currency: 'USD',
    subtotal: 25,
    quantity: 2,
    createdAt: '2027-01-01T12:00:00Z',
  };
  const [usd, ves] = salesBreakdown(
    [
      sale,
      sale,
      { ...sale, eventId: 'B', subtotal: 150 },
      { ...sale, currency: 'VES', subtotal: 0 },
    ],
    'all',
  );
  expect(usd.total).toBe(200);
  expect(usd.rows[0]).toMatchObject({ eventId: 'B', share: 75 });
  expect(usd.rows[1]).toMatchObject({ quantity: 4, orders: 2, share: 25 });
  expect(ves.rows[0]).toMatchObject({ share: 0, quantity: 2 });
});
