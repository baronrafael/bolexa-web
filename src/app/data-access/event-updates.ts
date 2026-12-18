import { Event, MockDatabaseState } from './models';
import { createMockId } from './mock/mock-helpers';
import { formatDateEsVe } from '../shared/formatting/formatters';

export function notifyEventChanges(state: MockDatabaseState, before: Event, after: Event) {
  const cancelled = after.status === 'cancelled' && before.status !== 'cancelled';
  const changes: string[] = [];
  if (cancelled) changes.push('Las entradas ya no son válidas para el acceso.');
  else if (after.status === 'published') {
    if (Date.parse(before.startsAt) !== Date.parse(after.startsAt))
      changes.push('Nuevo inicio · ' + formatDateEsVe(after.startsAt));
    if (
      (before.endsAt ? Date.parse(before.endsAt) : null) !==
      (after.endsAt ? Date.parse(after.endsAt) : null)
    )
      changes.push(
        after.endsAt ? 'Nuevo cierre · ' + formatDateEsVe(after.endsAt) : 'Cierre por confirmar',
      );
    if (before.venueId !== after.venueId) {
      const venue = state.venues.find((v) => v.id === after.venueId);
      if (venue) changes.push('Nuevo lugar · ' + venue.name + ', ' + venue.city);
    }
  }
  if (!changes.length) return;
  const users = new Set(
    state.tickets
      .filter((t) => t.eventId === after.id && t.status === 'valid')
      .map((t) => t.userId),
  );
  for (const order of state.orders) {
    if (
      order.eventId === after.id &&
      (order.status === 'manual_review' || (cancelled && order.status === 'paid'))
    )
      users.add(order.userId);
  }
  for (const userId of users) {
    (state.buyerUpdates ??= []).push({
      id: createMockId('event'),
      userId,
      eventId: after.id,
      createdAt: after.updatedAt,
      title: cancelled ? 'Evento cancelado' : 'Cambio en tu evento',
      message: changes.join(' · '),
    });
  }
}
