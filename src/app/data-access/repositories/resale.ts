import { inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { formatMoneyEsVe } from '../../shared/formatting/formatters';
import { MockDatabase } from '../mock/mock-database';
import type { Event, MockDatabaseState, Ticket, User } from '../models';
import { assignHolder, renewCode, ticketState } from '../ticket-state';

function summary(state: MockDatabaseState, event: Event) {
  const venue = state.venues.find((v) => v.id === event.venueId);
  if (!venue) return;
  const { id, title, slug, startsAt, coverImageUrl } = event;
  return {
    event: { id, title, slug, startsAt, coverImageUrl },
    venue: { name: venue.name, city: venue.city },
  };
}

function describe(state: MockDatabaseState, ticket: Ticket, event: Event) {
  const detail = summary(state, event);
  const type = state.ticketTypes.find(
    (t) => t.id === ticket.ticketTypeId && t.eventId === ticket.eventId,
  );
  if (!detail || !type) return;
  return { ...detail, type: type.name, seat: ticket.seat };
}

function quote(state: MockDatabaseState, ticket: Ticket, now: number) {
  const event = state.events.find((e) => e.id === ticket.eventId);
  if (
    !event ||
    event.status !== 'published' ||
    Date.parse(event.startsAt) <= now ||
    ticket.invitation ||
    ticket.checkedInAt ||
    ticketState(ticket, event, now) !== (ticket.listing ? 'listed' : 'valid')
  )
    return;
  const order = state.orders.find(
    (o) => o.id === ticket.orderId && o.eventId === event.id && o.status === 'paid',
  );
  const item = state.orderItems.find(
    (i) => i.orderId === order?.id && i.ticketTypeId === ticket.ticketTypeId,
  );
  const detail = describe(state, ticket, event);
  if (
    !order ||
    !item ||
    !detail ||
    !Number.isFinite(item.unitPrice) ||
    item.unitPrice <= 0 ||
    item.currency !== order.currency ||
    (ticket.seat && !item.seats?.includes(ticket.seat))
  )
    return;
  const listing = ticket.listing;
  if (
    listing &&
    (listing.sellerId !== ticket.userId ||
      listing.price !== item.unitPrice ||
      listing.currency !== item.currency)
  )
    return;
  return {
    ...detail,
    price: item.unitPrice,
    currency: item.currency,
  };
}

// A closed listing must remain reachable by its owner until they withdraw it.
function ownerDetails(state: MockDatabaseState, ticket: Ticket, now: number) {
  const details = quote(state, ticket, now);
  if (details) return { ...details, closed: false };
  const listing = ticket.listing;
  if (!listing || listing.sellerId !== ticket.userId) return;
  const event = state.events.find((e) => e.id === ticket.eventId);
  const previous = event && describe(state, ticket, event);
  if (!previous) return;
  return { ...previous, price: listing.price, currency: listing.currency, closed: true };
}

export type ResaleDetails = NonNullable<ReturnType<typeof quote>>;

@Injectable({ providedIn: 'root' })
export class ResaleRepository {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  readonly persisted = this.db.lastSavePersisted;

  event(eventId: string) {
    const state = this.db.state();
    const event = state.events.find((e) => e.id === eventId && e.status === 'published');
    return event && summary(state, event);
  }

  offers(eventId: string | null, now: number) {
    const state = this.db.state();
    const actor = this.auth.currentUser();
    if (actor.role !== 'consumer') return [];
    return state.tickets
      .flatMap((ticket) => {
        if (!ticket.listing || (eventId && eventId !== ticket.eventId)) return [];
        const details = quote(state, ticket, now);
        if (!details) return [];
        return [
          {
            ...details,
            id: ticket.listing.id,
            manageId: ticket.userId === actor.id ? ticket.id : null,
          },
        ];
      })
      .sort((a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt));
  }

  inventory(eventId: string | null, now: number) {
    const state = this.db.state();
    const actor = this.auth.currentUser();
    if (actor.role !== 'consumer') return [];
    return state.tickets
      .flatMap((ticket) => {
        if (ticket.userId !== actor.id || (eventId && ticket.eventId !== eventId)) return [];
        const detail = ownerDetails(state, ticket, now);
        if (!detail) return [];
        return [{ ...detail, id: ticket.id, listed: !!ticket.listing }];
      })
      .sort((a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt));
  }

  receipt(listingId: string, now: number) {
    const state = this.db.state();
    const actor = this.auth.currentUser();
    if (!listingId || actor.role !== 'consumer') return;
    const change = state.ownershipChanges?.find(
      (entry) =>
        entry.source.kind === 'resale' &&
        entry.source.listingId === listingId &&
        (entry.from === actor.id || entry.to === actor.id),
    );
    if (change?.source.kind !== 'resale') return;
    const ticket = state.tickets.find((entry) => entry.id === change.ticketId);
    if (!ticket) return;
    const event = state.events.find((e) => e.id === ticket.eventId);
    const detail = event && describe(state, ticket, event);
    if (!detail) return;
    return {
      details: { ...detail, price: change.source.amount, currency: change.source.currency },
      ticketId: ticket.id,
      buyer: change.to === actor.id,
      at: change.at,
      state:
        ticket.userId === actor.id ? ticketState(ticket, event, now) : ('transferred' as const),
    };
  }

  forOwner(id: string, now: number) {
    const state = this.db.state();
    const actor = this.auth.currentUser();
    const ticket = state.tickets.find((t) => t.id === id && t.userId === actor.id);
    if (!ticket || actor.role !== 'consumer') return;
    // An owner can withdraw even after sales close or the event changes.
    return { listingId: ticket.listing?.id, details: ownerDetails(state, ticket, now) };
  }

  publish(ticketId: string) {
    return this.change(
      (t) => t.id === ticketId,
      (state, ticket, actor) => {
        const details = quote(state, ticket, Date.now());
        if (ticket.userId !== actor.id || ticket.listing || !details)
          throw new Error('Esta entrada ya no se puede publicar. Revisa Mis entradas.');
        ticket.listing = {
          id: crypto.randomUUID(),
          sellerId: actor.id,
          price: details.price,
          currency: details.currency,
        };
        renewCode(ticket);
        return ticket.listing.id;
      },
    );
  }

  withdraw(listingId: string) {
    return this.change(
      (t) => t.listing?.id === listingId,
      (_, ticket, actor) => {
        if (ticket.userId !== actor.id || ticket.listing?.sellerId !== actor.id)
          throw new Error('Solo el titular puede retirar la publicación.');
        delete ticket.listing;
        renewCode(ticket);
        return ticket.id;
      },
    );
  }

  simulatePurchase(listingId: string, result: 'approved' | 'declined') {
    return this.change(
      (t) => t.listing?.id === listingId,
      (state, ticket, buyer) => {
        const details = quote(state, ticket, Date.now());
        if (!details || !ticket.listing || ticket.userId === buyer.id)
          throw new Error('La oferta ya no está disponible para esta cuenta.');
        if (result !== 'approved')
          throw new Error(
            'Pago de prueba rechazado. La entrada sigue en venta y no se hizo ningún cargo.',
          );
        const sellerId = ticket.userId;
        // Reassign the existing admission without adding inventory or organizer revenue.
        assignHolder(state, ticket, buyer, {
          kind: 'resale',
          listingId,
          amount: details.price,
          currency: details.currency,
        });
        delete ticket.listing;
        const receipt = {
          resale: true,
          id: listingId,
          eventId: ticket.eventId,
          createdAt: ticket.updatedAt,
        };
        const total = formatMoneyEsVe(details.price, details.currency);
        (state.buyerUpdates ??= []).push(
          {
            ...receipt,
            userId: sellerId,
            title: 'Venta simulada',
            message: total + ' · La entrada cambió de titular. No se envió dinero.',
          },
          {
            ...receipt,
            userId: buyer.id,
            title: 'Compra de reventa simulada',
            message: total + ' · Tienes un nuevo QR en Mis entradas. Sin cargos reales.',
          },
        );
        return ticket.id;
      },
    );
  }

  private change(
    match: (t: Ticket) => boolean,
    apply: (state: MockDatabaseState, ticket: Ticket, user: User) => string,
  ) {
    const accountId = this.auth.currentUser().id;
    return this.db.transaction(() => {
      let result = '';
      this.db.update((state) => {
        const actor = this.auth.currentUser();
        const ticket = state.tickets.find(match);
        if (!ticket || actor.role !== 'consumer' || accountId !== actor.id)
          throw new Error('Esta operación ya no está disponible. Revisa Mis entradas.');
        ticket.updatedAt = new Date().toISOString();
        result = apply(state, ticket, actor);
      });
      return result;
    });
  }
}
