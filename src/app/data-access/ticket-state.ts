import { Event, Ticket } from './models';
import { formatDateEsVe } from '../shared/formatting/formatters';

export const ticketLabels = {
  valid: 'Válida',
  used: 'Usada',
  cancelled: 'Cancelada',
  refunded: 'Reembolsada',
  expired: 'Evento finalizado',
  unavailable: 'No disponible',
};
export type TicketState = keyof typeof ticketLabels;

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
    return now >= end ? 'expired' : 'valid';
  }
  // Without an end time, allow admission throughout the local event day.
  if (
    now > start &&
    formatDateEsVe(event.startsAt, { dateStyle: 'short' }) !==
      formatDateEsVe(new Date(now), { dateStyle: 'short' })
  )
    return 'expired';
  return 'valid';
}
