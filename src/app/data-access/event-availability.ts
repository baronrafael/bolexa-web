import type { Event, MockDatabaseState, Order, TicketType } from './models';

export function isOnSale(event: Event): boolean {
  return event.status === 'published' && Date.parse(event.startsAt) > Date.now();
}

export function availableQuantity(
  type: Pick<TicketType, 'quantityTotal' | 'quantitySold' | 'status'>,
): number {
  return type.status === 'active' ? Math.max(0, type.quantityTotal - type.quantitySold) : 0;
}

// There is no "skip queue" or pass id in the buyer's input. Only a pass attached
// to this buyer and event in the inventory store can authorize a gated sale.
export function queuePassFor(
  state: MockDatabaseState,
  eventId: string,
  userId: string,
  order?: Order,
) {
  const event = state.events.find((e) => e.id === eventId);
  if (!event?.requiresQueue && !order?.queuePassId) return;
  const now = Date.now();
  const pass = state.queuePasses?.find(
    (p) =>
      p.id &&
      p.eventId === eventId &&
      p.userId === userId &&
      Number.isFinite(p.expires) &&
      p.expires > now &&
      (order ? p.id === order.queuePassId && p.orderId === order.id : !p.orderId && !p.archived),
  );
  if (!pass) throw new Error('Necesitas un turno vigente de la fila para este evento.');
  return pass;
}
