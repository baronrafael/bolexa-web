import type { Currency, EventDetail, Order } from '../../../data-access/models';
import { formatDateEsVe } from '../../../shared/formatting/formatters';

// Only the information printed on a receipt crosses the export boundary.
export function receiptData(
  order: Order,
  items: { label: string; quantity: number; currency: Currency; unitPrice: number }[],
  detail: EventDetail | null,
  method: string,
) {
  const { id, createdAt, total, subtotal, fees, currency } = order;
  return {
    id,
    date: formatDateEsVe(createdAt),
    total,
    subtotal,
    fees,
    currency,
    method,
    items: items.map(({ label, quantity, unitPrice }) => ({ label, quantity, unitPrice })),
    title: detail?.event.title ?? 'Evento',
    venue: detail?.venue ? detail.venue.name + ' · ' + detail.venue.city : '',
    starts:
      detail && Number.isFinite(Date.parse(detail.event.startsAt))
        ? formatDateEsVe(detail.event.startsAt)
        : '',
  };
}
export type ReceiptData = ReturnType<typeof receiptData>;
