import { Currency, PaidSale } from '../../data-access/models';

export const periods = [
  { id: 'all', label: 'Todo el historial' },
  { id: '7', label: 'Últimos 7 días' },
  { id: '30', label: 'Últimos 30 días' },
] as const;
export type Period = (typeof periods)[number]['id'];
export function parsePeriod(value: string | null | undefined): Period {
  return periods.find((p) => p.id === value)?.id ?? 'all';
}
// Local calendar days in Venezuela, including today.
export function salesWindow(period: Period, now = Date.now()) {
  if (period === 'all') return (_date: string) => true;
  const day = 86400000,
    offset = 4 * 3600000;
  const end = (Math.floor((now - offset) / day) + 1) * day + offset;
  const start = end - Number(period) * day;
  return (date: string) => {
    const time = Date.parse(date);
    return time >= start && time < end;
  };
}

interface SalesRow {
  eventId: string;
  amount: number;
  quantity: number;
  orders: number;
}
export function salesBreakdown(sales: PaidSale[], period: Period, now = Date.now()) {
  const included = salesWindow(period, now);
  const currencies = new Map<Currency, Map<string, SalesRow>>();
  for (const sale of sales) {
    if (!included(sale.createdAt)) continue;
    const rows = currencies.get(sale.currency) ?? new Map<string, SalesRow>();
    currencies.set(sale.currency, rows);
    const row = rows.get(sale.eventId) ?? {
      eventId: sale.eventId,
      amount: 0,
      quantity: 0,
      orders: 0,
    };
    row.amount += sale.subtotal;
    row.quantity += sale.quantity;
    row.orders++;
    rows.set(sale.eventId, row);
  }
  return Array.from(currencies, ([currency, group]) => {
    const rows = Array.from(group.values()).sort(
      (a, b) => b.amount - a.amount || b.quantity - a.quantity,
    );
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return {
      currency,
      total,
      rows: rows.map((row) => ({ ...row, share: total ? (100 * row.amount) / total : 0 })),
    };
  });
}
