import type { Event, TicketType } from './models';

export function isOnSale(event: Event): boolean {
  return event.status === 'published' && Date.parse(event.startsAt) > Date.now();
}

export function availableQuantity(
  type: Pick<TicketType, 'quantityTotal' | 'quantitySold' | 'status'>,
): number {
  return type.status === 'active' ? Math.max(0, type.quantityTotal - type.quantitySold) : 0;
}
