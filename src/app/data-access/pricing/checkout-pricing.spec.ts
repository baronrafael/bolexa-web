import { calculateOrderTotals, PLATFORM_FEE_RATE, priceWithService } from './checkout-pricing';

describe('calculateOrderTotals', () => {
  it('calculates subtotal, platform fees and total', () => {
    const totals = calculateOrderTotals([
      { quantity: 2, unitPrice: 35, currency: 'USD' },
      { quantity: 1, unitPrice: 75, currency: 'USD' },
    ]);

    expect(PLATFORM_FEE_RATE).toBe(0.08);
    expect(totals).toEqual({
      subtotal: 145,
      fees: 11.6,
      total: 156.6,
      currency: 'USD',
    });
  });

  it('quotes the checkout price of a single ticket and rounds service once per order', () => {
    expect(priceWithService(18.52)).toBe(20);
    expect(priceWithService(18.53)).toBe(20.01);
    expect(priceWithService(11.07)).toBe(
      calculateOrderTotals([{ quantity: 1, unitPrice: 11.07, currency: 'VES' }]).total,
    );
    expect(calculateOrderTotals([{ quantity: 3, unitPrice: 11.07 }]).total).toBe(35.87);
  });

  it('defaults to USD when no items are selected', () => {
    expect(calculateOrderTotals([])).toEqual({
      subtotal: 0,
      fees: 0,
      total: 0,
      currency: 'USD',
    });
  });
  it('does not sum different currencies', () => {
    expect(() =>
      calculateOrderTotals([
        { currency: 'USD', quantity: 1, unitPrice: 20 },
        { currency: 'VES', quantity: 1, unitPrice: 500 },
      ]),
    ).toThrow('moneda');
  });
});
