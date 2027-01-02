import { inject, Injectable } from '@angular/core';
import { EventDetail, Order, Ticket } from '../models';
import { MockDatabase } from '../mock/mock-database';
import { clone, mockReadDelay } from '../mock/mock-helpers';

export interface PurchaseItem {
  order: Pick<
    Order,
    | 'id'
    | 'eventId'
    | 'status'
    | 'createdAt'
    | 'total'
    | 'currency'
    | 'paymentMethod'
    | 'paymentCheckPending'
  >;
  title?: string;
  coverImageUrl?: string;
  count: number;
}

export interface TicketListItemReadModel {
  ticket: Ticket;
  eventDetail: EventDetail | null;
  ticketTypeName: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class TicketsRepository {
  private readonly database = inject(MockDatabase);

  async listMyTicketItems(userId: string): Promise<TicketListItemReadModel[]> {
    await mockReadDelay();

    const state = this.database.snapshot();
    const tickets = state.tickets.filter((ticket) => ticket.userId === userId);

    return tickets
      .map((ticket) => {
        const event = state.events.find((candidate) => candidate.id === ticket.eventId);
        const venue = event
          ? state.venues.find((candidate) => candidate.id === event.venueId)
          : undefined;
        const organizer = event
          ? state.organizers.find((candidate) => candidate.id === event.organizerId)
          : undefined;
        const ticketTypes = state.ticketTypes.filter(
          (ticketType) => ticketType.eventId === ticket.eventId,
        );
        const ticketTypeName = ticketTypes.find(
          (ticketType) => ticketType.id === ticket.ticketTypeId,
        )?.name;
        const eventDetail =
          event && venue && organizer ? { event, venue, organizer, ticketTypes } : null;

        return clone({
          ticket,
          eventDetail,
          ticketTypeName: ticket.seat
            ? (ticketTypeName ?? 'Entrada') + ' · Butaca ' + ticket.seat
            : (ticketTypeName ?? null),
        });
      })
      .sort((first, second) => this.sortByEventDate(first, second));
  }

  async listPurchases(userId: string): Promise<PurchaseItem[]> {
    await mockReadDelay();
    const state = this.database.snapshot();
    const events = new Map(state.events.map((event) => [event.id, event]));
    const counts = new Map<string, number>();
    for (const item of state.orderItems)
      counts.set(item.orderId, (counts.get(item.orderId) ?? 0) + item.quantity);
    return state.orders
      .filter((order) => order.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(
        ({
          id,
          eventId,
          status,
          createdAt,
          total,
          currency,
          paymentMethod,
          paymentCheckPending,
        }) => {
          const event = events.get(eventId);
          return {
            order: {
              id,
              eventId,
              status,
              createdAt,
              total,
              currency,
              paymentMethod,
              paymentCheckPending,
            },
            title: event?.title,
            coverImageUrl: event?.coverImageUrl,
            count: counts.get(id) ?? 0,
          };
        },
      );
  }

  async getTicketById(ticketId: string, userId?: string): Promise<Ticket | null> {
    await mockReadDelay();

    const ticket = this.database
      .snapshot()
      .tickets.find(
        (candidate) => candidate.id === ticketId && (!userId || candidate.userId === userId),
      );

    return ticket ? clone(ticket) : null;
  }

  private sortByEventDate(first: TicketListItemReadModel, second: TicketListItemReadModel): number {
    const firstTime = first.eventDetail?.event.startsAt
      ? new Date(first.eventDetail.event.startsAt).getTime()
      : Number.MAX_SAFE_INTEGER;
    const secondTime = second.eventDetail?.event.startsAt
      ? new Date(second.eventDetail.event.startsAt).getTime()
      : Number.MAX_SAFE_INTEGER;

    return firstTime - secondTime;
  }
}
