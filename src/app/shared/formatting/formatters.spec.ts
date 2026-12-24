import { formatDateEsVe, formatMoneyEsVe } from './formatters';

describe('Shared formatting', () => {
  it('keeps the local day in Caracas after displaying a date in another time zone', () => {
    const midnight = '2027-01-10T01:00:00.000Z';
    const day = { day: '2-digit' } as const;
    expect(formatDateEsVe(midnight, day)).toBe('09');
    expect(formatDateEsVe(midnight, { ...day, timeZone: 'UTC' })).toBe('10');
    expect(formatDateEsVe(midnight, day)).toBe('09');
  });

  it('keeps currencies and rounding options separate when reusing formatters', () => {
    const amount = 23.58;
    const options = { currencyDisplay: 'code', style: 'currency' } as const;
    for (const currency of ['USD', 'VES', 'USD']) {
      const expected = new Intl.NumberFormat('es-VE', { ...options, currency });
      expect(formatMoneyEsVe(amount, currency, options)).toBe(expected.format(amount));
      const rounded = { ...options, maximumFractionDigits: 0 };
      expect(formatMoneyEsVe(amount, currency, rounded)).toBe(
        new Intl.NumberFormat('es-VE', { ...rounded, currency }).format(amount),
      );
    }
  });
});
