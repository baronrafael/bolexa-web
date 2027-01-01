import { needsReview, releaseOrderHold } from '../payment-review';
import { notifyEventChanges } from '../event-updates';
import { eventErrors, inventoryError, TicketDraft } from '../event-rules';
import { MockAuth } from '../../core/auth/mock-auth';
import { fulfillOrder } from './order-fulfillment';
import { isOnSale } from '../event-availability';
import { inject, Injectable } from '@angular/core';
import { attendeeTicket } from '../ticket-state';
import {
  Attendee,
  Currency,
  Event,
  EventCategory,
  EventDetail,
  EventStatus,
  Order,
  OrderItem,
  OrganizerDashboardSummary,
  Ticket,
  TicketType,
  TicketTypeStatus,
  User,
  Venue,
} from '../models';
import { MockDatabase } from '../mock/mock-database';
import { clone, mockDelay, mockReadDelay, nowIso } from '../mock/mock-helpers';

export interface SaveOrganizerEventInput {
  showZoneMap?: boolean;
  title: string;
  category: EventCategory;
  description: string;
  venueId: string;
  startsAt: string;
  endsAt?: string;
  coverImageUrl?: string;
  status: Extract<EventStatus, 'draft' | 'published'>;
}

export interface SaveTicketTypeInput {
  name: string;
  description?: string;
  price: number;
  currency: Currency;
  quantityTotal: number;
  status: TicketTypeStatus;
}

// Merge only the fields this editor changed. A competing edit to the same field
// must be resolved by the organizer before the inventory can be overwritten.
function mergeTier(
  current: TicketType,
  original: SaveTicketTypeInput,
  draft: SaveTicketTypeInput,
): SaveTicketTypeInput {
  function field<K extends keyof SaveTicketTypeInput>(key: K): SaveTicketTypeInput[K] {
    const before = original[key] ?? '';
    const proposed = draft[key] ?? '';
    const stored = current[key] ?? '';
    if (before === proposed) return current[key];
    if (before !== stored && proposed !== stored)
      throw new Error(
        'Esta entrada cambió en otra pestaña. Recarga el inventario y revisa los cambios antes de guardar.',
      );
    return draft[key];
  }
  return {
    name: field('name'),
    description: field('description'),
    price: field('price'),
    quantityTotal: field('quantityTotal'),
    currency: field('currency'),
    status: field('status'),
  };
}

export interface OrganizerOrder {
  order: Order;
  buyer: User;
  items: OrderItem[];
  tickets: Ticket[];
}

@Injectable({
  providedIn: 'root',
})
export class OrganizerRepository {
  private readonly database = inject(MockDatabase);
  private readonly auth = inject(MockAuth);

  readonly lastSavePersisted = this.database.lastSavePersisted;
  pendingPayments(organizerId: string) {
    const counts = new Map<string, number>();
    for (const order of this.database.state().orders) {
      if (needsReview(order)) counts.set(order.eventId, (counts.get(order.eventId) ?? 0) + 1);
    }
    return this.navigationEvents(organizerId)
      .filter((event) => counts.has(event.id))
      .map((event) => ({ ...event, count: counts.get(event.id)! }));
  }
  navigationEvents(organizerId: string) {
    return this.database
      .state()
      .events.filter((e) => e.organizerId === organizerId)
      .sort(
        (a, b) =>
          Number(isOnSale(b)) - Number(isOnSale(a)) ||
          Date.parse(a.startsAt) - Date.parse(b.startsAt),
      )
      .map(({ id, title }) => ({ id, title }));
  }

  async getDashboard(organizerId: string): Promise<OrganizerDashboardSummary> {
    await mockReadDelay();

    const events = this.listEventDetailsForOrganizer(organizerId);
    const eventIds = new Set(events.map((detail) => detail.event.id));
    const state = this.database.snapshot();
    const orders = state.orders.filter((order) => eventIds.has(order.eventId));
    const paidOrders = orders.filter((order) => order.status === 'paid');
    const quantities = new Map<string, number>();
    for (const item of state.orderItems)
      quantities.set(item.orderId, (quantities.get(item.orderId) ?? 0) + item.quantity);
    const reviewCounts = new Map<string, number>();
    for (const order of orders)
      if (needsReview(order))
        reviewCounts.set(order.eventId, (reviewCounts.get(order.eventId) ?? 0) + 1);
    const checkIns = state.checkIns.filter(
      (checkIn) => eventIds.has(checkIn.eventId) && checkIn.status === 'accepted',
    );

    return clone({
      sales: paidOrders.map(({ id, eventId, currency, subtotal, createdAt }) => ({
        eventId,
        currency,
        subtotal,
        createdAt,
        quantity: quantities.get(id) ?? 0,
      })),
      revenueByCurrency: paidOrders.reduce<Partial<Record<Currency, number>>>((totals, order) => {
        totals[order.currency] = (totals[order.currency] ?? 0) + order.subtotal;
        return totals;
      }, {}),
      eventTitles: Object.fromEntries(events.map(({ event }) => [event.id, event.title])),
      reviewQueue: Array.from(reviewCounts, ([eventId, count]) => ({ eventId, count })),
      paidCount: paidOrders.length,
      ticketsSold: events.reduce(
        (total, event) =>
          total + event.ticketTypes.reduce((sum, t) => sum + (t.paidQuantity ?? 0), 0),
        0,
      ),
      checkIns: checkIns.length,
      upcomingEvents: events
        .filter((d) => isOnSale(d.event))
        .sort((a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt)),
      recentOrders: orders
        .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt))
        .slice(0, 5),
    });
  }

  async listEvents(organizerId: string): Promise<EventDetail[]> {
    await mockReadDelay();

    return clone(this.listEventDetailsForOrganizer(organizerId));
  }

  async getEvent(organizerId: string, eventId: string): Promise<EventDetail | null> {
    await mockReadDelay();

    return clone(
      this.listEventDetailsForOrganizer(organizerId).find(
        (detail) => detail.event.id === eventId,
      ) ?? null,
    );
  }

  async listVenues(): Promise<Venue[]> {
    await mockReadDelay();

    return this.database.snapshot().venues.map((venue) => clone(venue));
  }

  async saveEvent(
    organizerId: string,
    eventId: string | null,
    input: SaveOrganizerEventInput,
    tiers: TicketDraft[],
    original?: TicketType[],
  ): Promise<Event> {
    await mockDelay();
    const now = nowIso();
    const id = eventId ?? 'event-' + crypto.randomUUID();
    const result = await this.database.transaction((update) =>
      update((state) => {
        const previous = state.events.find((e) => e.id === id && e.organizerId === organizerId);
        if (!state.organizers.some((o) => o.id === organizerId) || (eventId && !previous))
          throw new Error('No se encontró el evento para esta cuenta.');
        if (previous && previous.status !== 'draft' && previous.status !== 'published')
          throw new Error('Este evento ya no se puede editar.');
        const venue = state.venues.find((v) => v.id === input.venueId);
        if (!venue) throw new Error('Selecciona un lugar disponible.');
        const existing = state.ticketTypes.filter((t) => t.eventId === id);
        const ids = tiers.filter((t) => t.id).map((t) => t.id);
        if (existing.length !== ids.length || existing.some((t) => !ids.includes(t.id)))
          throw new Error('El inventario cambió. Recarga el evento antes de guardar.');
        const updated = tiers.map((tier): TicketType => {
          const old = existing.find((t) => t.id === tier.id);
          const baseline = original?.find((t) => t.id === tier.id);
          // The full event editor previews all tiers together. Never publish a
          // different inventory from the one the organizer just reviewed.
          if (old && baseline && old.updatedAt !== baseline.updatedAt)
            throw new Error('El inventario cambió. Recarga el evento antes de guardar.');
          if (old && old.currency !== tier.currency)
            throw new Error('Conserva la moneda de las entradas existentes.');
          const sold = old?.quantitySold ?? 0;
          if (sold && old?.seatsPerRow !== tier.seatsPerRow)
            throw new Error('Conserva la distribución de las zonas con ventas.');
          if (
            sold &&
            old?.seatsPerRow &&
            (previous?.venueId !== input.venueId || old.quantityTotal !== tier.quantityTotal)
          )
            throw new Error(
              'No puedes cambiar el lugar ni el cupo de una zona con butacas vendidas.',
            );
          return {
            ...old,
            id: old?.id ?? 'ticket-type-' + crypto.randomUUID(),
            eventId: id,
            name: tier.name.trim(),
            description: tier.description?.trim() || undefined,
            price: tier.price,
            currency: tier.currency,
            quantityTotal: tier.quantityTotal,
            quantitySold: sold,
            seatsPerRow: tier.seatsPerRow,
            status: this.normalizeTicketTypeStatus(tier.status, tier.quantityTotal, sold),
            createdAt: old?.createdAt ?? now,
            updatedAt: now,
          };
        });
        const errors = eventErrors(
          input,
          updated,
          venue.capacity,
          previous?.status === 'published',
        );
        const error = Object.values(errors).find(Boolean);
        if (error) throw new Error(error);
        const base = this.slugify(input.title) || 'evento';
        let slug = previous?.slug ?? base;
        if (!previous)
          for (let i = 2; state.events.some((e) => e.slug === slug); i++) slug = base + '-' + i;
        const { showZoneMap, ...fields } = input;
        const event: Event = {
          ...previous,
          ...fields,
          zoneOrder: showZoneMap
            ? updated.map((t) => t.id)
            : showZoneMap === false || previous?.venueId !== input.venueId
              ? []
              : previous?.zoneOrder,
          id,
          organizerId,
          slug,
          title: input.title.trim(),
          description: input.description.trim(),
          coverImageUrl: input.coverImageUrl?.trim() || undefined,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        };
        if (previous) {
          notifyEventChanges(state, previous, event);
          Object.assign(previous, event);
        } else state.events.push(event);
        for (const tier of updated) {
          const current = existing.find((t) => t.id === tier.id);
          if (current) Object.assign(current, tier);
          else state.ticketTypes.push(tier);
        }
      }),
    );
    return result.events.find((e) => e.id === id)!;
  }

  async createTicketType(
    organizerId: string,
    eventId: string,
    input: SaveTicketTypeInput,
  ): Promise<EventDetail | null> {
    await mockDelay();

    if (!this.eventBelongsToOrganizer(organizerId, eventId)) {
      return null;
    }

    const now = new Date().toISOString();
    const ticketType: TicketType = {
      id: `ticket-type-${crypto.randomUUID()}`,
      eventId,
      name: input.name,
      description: input.description || undefined,
      price: input.price,
      currency: input.currency,
      quantityTotal: input.quantityTotal,
      quantitySold: 0,
      status: this.normalizeTicketTypeStatus(input.status, input.quantityTotal, 0),
      createdAt: now,
      updatedAt: now,
    };

    await this.database.modify((state) => {
      if (state.ticketTypes.some((t) => t.eventId === eventId && t.currency !== input.currency))
        throw new Error('Usa la misma moneda para todas las entradas del evento.');
      const event = state.events.find((e) => e.id === eventId);
      const error = inventoryError(
        [...state.ticketTypes.filter((t) => t.eventId === eventId), ticketType],
        state.venues.find((v) => v.id === event?.venueId)?.capacity,
      );
      if (error) throw new Error(error);
      state.ticketTypes.push(ticketType);
      if (event?.zoneOrder?.length) event.zoneOrder.push(ticketType.id);
    });

    return this.getEvent(organizerId, eventId);
  }

  async updateTicketType(
    organizerId: string,
    eventId: string,
    ticketTypeId: string,
    draft: SaveTicketTypeInput,
    original: SaveTicketTypeInput,
  ): Promise<EventDetail | null> {
    await mockDelay();

    if (!this.eventBelongsToOrganizer(organizerId, eventId)) {
      return null;
    }

    await this.database.transaction((update) =>
      update((state) => {
        const ticketType = state.ticketTypes.find(
          (candidate) => candidate.id === ticketTypeId && candidate.eventId === eventId,
        );

        if (!ticketType) throw new Error('La entrada ya no existe. Recarga el inventario.');
        const input = mergeTier(ticketType, original, draft);

        if (state.ticketTypes.some((t) => t.eventId === eventId && t.currency !== input.currency))
          throw new Error('Usa la misma moneda para todas las entradas del evento.');
        if (
          ticketType.seatsPerRow &&
          ticketType.quantitySold &&
          ticketType.quantityTotal !== input.quantityTotal
        )
          throw new Error('Conserva el cupo de la zona con butacas vendidas.');
        ticketType.name = input.name;
        ticketType.description = input.description || undefined;
        ticketType.price = input.price;
        ticketType.currency = input.currency;
        ticketType.quantityTotal = input.quantityTotal;
        ticketType.status = this.normalizeTicketTypeStatus(
          input.status,
          ticketType.quantityTotal,
          ticketType.quantitySold,
        );
        const event = state.events.find((e) => e.id === eventId);
        const error = inventoryError(
          state.ticketTypes.filter((t) => t.eventId === eventId),
          state.venues.find((v) => v.id === event?.venueId)?.capacity,
        );
        if (error) throw new Error(error);
        ticketType.updatedAt = new Date().toISOString();
      }),
    );

    return this.getEvent(organizerId, eventId);
  }

  orderRevision(organizerId: string, eventId: string) {
    if (!this.eventBelongsToOrganizer(organizerId, eventId)) return '';
    return this.database
      .state()
      .orders.filter((o) => o.eventId === eventId)
      .map((o) => o.id + '/' + o.status)
      .join(',');
  }

  async listEventOrders(organizerId: string, eventId: string): Promise<OrganizerOrder[]> {
    await mockReadDelay();

    if (!this.eventBelongsToOrganizer(organizerId, eventId)) {
      return [];
    }

    const state = this.database.snapshot();

    return state.orders
      .filter((order) => order.eventId === eventId)
      .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
      .map((order) => {
        const buyer = state.users.find((user) => user.id === order.userId);

        if (!buyer) {
          throw new Error(`Mock order ${order.id} has invalid buyer.`);
        }

        return clone({
          order,
          buyer: {
            ...buyer,
            name: order.buyerName ?? buyer.name,
            email: order.buyerEmail ?? buyer.email,
          },
          items: state.orderItems.filter((item) => item.orderId === order.id),
          tickets: state.tickets.filter((ticket) => ticket.orderId === order.id),
        });
      });
  }

  approveManualReviewOrder(organizerId: string, eventId: string, orderId: string) {
    return this.reviewOrder(organizerId, eventId, orderId, 'approve');
  }

  rejectManualReviewOrder(organizerId: string, eventId: string, orderId: string) {
    return this.reviewOrder(organizerId, eventId, orderId, 'reject');
  }

  closeExpiredReview(organizerId: string, eventId: string, orderId: string) {
    return this.reviewOrder(organizerId, eventId, orderId, 'close');
  }

  private async reviewOrder(
    organizerId: string,
    eventId: string,
    orderId: string,
    action: 'approve' | 'reject' | 'close',
  ): Promise<(OrganizerOrder & { applied: boolean }) | null> {
    if (this.auth.currentOrganizerId() !== organizerId) return null;
    await mockDelay();
    let applied = false;
    const authorized = await this.database.transaction((update) => {
      if (
        this.auth.currentOrganizerId() !== organizerId ||
        !this.eventBelongsToOrganizer(organizerId, eventId)
      )
        return false;
      update((state) => {
        const order = state.orders.find((o) => o.id === orderId && o.eventId === eventId);
        if (!order) return;
        if (
          action === 'close'
            ? !(order.status === 'expired' && order.paymentCheckPending)
            : order.status !== 'manual_review'
        )
          return;
        applied = true;
        if (action === 'approve') fulfillOrder(state, order);
        else {
          releaseOrderHold(state, order);
          order.status = 'cancelled';
          delete order.paymentCheckPending;
          order.updatedAt = nowIso();
        }
      });
      return true;
    });
    if (!authorized) return null;
    const current = await this.getOrganizerOrder(organizerId, eventId, orderId);
    return current ? { ...current, applied } : null;
  }

  async listEventAttendees(organizerId: string, eventId: string): Promise<Attendee[]> {
    await mockReadDelay();

    if (!this.eventBelongsToOrganizer(organizerId, eventId)) {
      return [];
    }

    return this.buildAttendees(eventId);
  }

  private buildAttendees(eventId: string): Attendee[] {
    const state = this.database.snapshot();

    return state.tickets
      .filter((ticket) => ticket.eventId === eventId)
      .map((ticket) => {
        const ticketType = state.ticketTypes.find(
          (candidate) => candidate.id === ticket.ticketTypeId,
        );
        const order = state.orders.find((candidate) => candidate.id === ticket.orderId);
        const user = state.users.find((candidate) => candidate.id === ticket.userId);

        if (!ticketType || !order || !user) {
          throw new Error(`Mock attendee ${ticket.id} has invalid relationships.`);
        }

        return clone({ ticket: attendeeTicket(ticket), ticketType, order, user });
      });
  }

  private async getOrganizerOrder(
    organizerId: string,
    eventId: string,
    orderId: string,
  ): Promise<OrganizerOrder | null> {
    const orders = await this.listEventOrders(organizerId, eventId);

    return orders.find((entry) => entry.order.id === orderId) ?? null;
  }

  private listEventDetailsForOrganizer(organizerId: string): EventDetail[] {
    const state = this.database.snapshot();
    const organizer = state.organizers.find((candidate) => candidate.id === organizerId);

    if (!organizer) {
      return [];
    }

    const { quantities, revenues } = this.database.paidSales();
    return state.events
      .filter((event) => event.organizerId === organizerId)
      .map((event) => {
        const venue = state.venues.find((candidate) => candidate.id === event.venueId);

        if (!venue) {
          throw new Error(`Mock event ${event.id} has invalid venue.`);
        }

        return clone({
          event,
          organizer,
          venue,
          ticketTypes: state.ticketTypes
            .filter((ticketType) => ticketType.eventId === event.id)
            .map((t) => ({
              ...t,
              paidQuantity: quantities.get(t.id) ?? 0,
              paidRevenue: revenues.get(t.id) ?? 0,
            })),
        });
      });
  }

  private eventBelongsToOrganizer(organizerId: string, eventId: string): boolean {
    return this.database
      .snapshot()
      .events.some((event) => event.id === eventId && event.organizerId === organizerId);
  }

  private normalizeTicketTypeStatus(
    status: TicketTypeStatus,
    quantityTotal: number,
    quantitySold: number,
  ): TicketTypeStatus {
    return quantitySold >= quantityTotal ? 'sold_out' : status;
  }

  private slugify(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
}
