import { Currency, EventDetail } from '../../data-access/models';
import { formatMoneyEsVe } from '../../shared/formatting/formatters';
export function eventSales(detail: EventDetail) {
  let paid = 0,
    occupied = 0,
    capacity = 0;
  const amounts = new Map<Currency, number>();
  for (const type of detail.ticketTypes) {
    paid += type.paidQuantity ?? 0;
    capacity += type.quantityTotal;
    occupied += type.quantitySold;
    amounts.set(type.currency, (amounts.get(type.currency) ?? 0) + (type.paidRevenue ?? 0));
  }
  return {
    paid,
    occupied,
    capacity,
    revenue:
      Array.from(amounts, ([currency, value]) => formatMoneyEsVe(value, currency)).join(' · ') ||
      '—',
  };
}
