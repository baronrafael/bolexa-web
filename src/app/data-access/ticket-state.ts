import { Attendee, Event, Ticket, User, MockDatabaseState, OwnershipChange } from './models';
import { formatDateEsVe } from '../shared/formatting/formatters';

export const ticketLabels = {
  valid: 'Válida',
  listed: 'En reventa',
  used: 'Usada',
  cancelled: 'Cancelada',
  refunded: 'Reembolsada',
  expired: 'Evento finalizado',
  unavailable: 'No disponible',
};
export type TicketState = keyof typeof ticketLabels;

export function attendeeTicket(ticket: Ticket): Attendee['ticket'] {
  return ticket.listing && ticket.status === 'valid'
    ? { ...ticket, status: 'listed', qrCode: '' }
    : ticket;
}

export function isEventDay(startsAt: string, now: number): boolean {
  return (
    formatDateEsVe(startsAt, { dateStyle: 'short' }) ===
    formatDateEsVe(new Date(now), { dateStyle: 'short' })
  );
}

export function ticketState(ticket: Ticket, event: Event | undefined, now: number): TicketState {
  if (ticket.status !== 'valid') return ticket.status;
  if (!event || event.status === 'draft' || !ticket.qrCode.trim()) return 'unavailable';
  if (event.status === 'cancelled') return 'cancelled';
  if (event.status === 'completed') return 'expired';
  const start = Date.parse(event.startsAt);
  if (!Number.isFinite(start)) return 'unavailable';
  if (event.endsAt) {
    const end = Date.parse(event.endsAt);
    if (!Number.isFinite(end) || end <= start) return 'unavailable';
    if (now >= end) return 'expired';
  }
  // Without an end time, allow admission throughout the local event day.
  if (!event.endsAt && now > start && !isEventDay(event.startsAt, now)) return 'expired';
  return ticket.listing ? 'listed' : 'valid';
}

export function transferable(state: MockDatabaseState, ticket: Ticket) {
  return (
    ticketState(
      ticket,
      state.events.find((e) => e.id === ticket.eventId),
      Date.now(),
    ) === 'valid' && state.orders.some((o) => o.id === ticket.orderId && o.status === 'paid')
  );
}

export function renewCode(ticket: Ticket) {
  ticket.qrCode = 'BLX-' + crypto.randomUUID().toUpperCase();
}

export function assignHolder(
  state: MockDatabaseState,
  ticket: Ticket,
  recipient: User,
  source: OwnershipChange['source'],
) {
  (state.ownershipChanges ??= []).push({
    ticketId: ticket.id,
    at: new Date().toISOString(),
    from: ticket.userId,
    to: recipient.id,
    source,
  });
  ticket.userId = recipient.id;
  ticket.holderName = recipient.name;
  ticket.holderEmail = recipient.email;
  renewCode(ticket);
}
