import type { EventDetail } from '../../../data-access/models';

export function mappedTiers(detail: EventDetail | null) {
  const order = detail?.event.zoneOrder;
  if (
    !detail ||
    detail.event.venueId !== detail.venue.id ||
    !order ||
    order.length < 2 ||
    order.length !== detail.ticketTypes.length ||
    new Set(order).size !== order.length
  )
    return [];
  const byId = new Map(detail.ticketTypes.map((t) => [t.id, t]));
  return order.every((id) => byId.has(id)) ? order.map((id) => byId.get(id)!) : [];
}
