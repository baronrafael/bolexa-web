import { MockAuth } from '../../core/auth/mock-auth';
import { inject, Injectable } from '@angular/core';
import {
  CreateOrderInput,
  EventDetail,
  MockDatabaseState,
  Order,
  OrderItem,
  PayOrderInput,
  Ticket,
} from '../models';
import { MockDatabase } from '../mock/mock-database';
import { clone, mockDelay, mockReadDelay } from '../mock/mock-helpers';

// Load validation and issuance concurrently with the simulated write, before opening the transaction.
async function loadOrderActions() {
  const [actions] = await Promise.all([
    import('./order-fulfillment').catch(() => {
      throw new Error(
        'No se pudo cargar el módulo de compra. Recarga la página e inténtalo de nuevo.',
      );
    }),
    mockDelay(),
  ]);
  return actions;
}

function receiptTicket(ticket: Ticket, userId: string): Ticket {
  if (ticket.userId === userId) return ticket;
  return {
    ...ticket,
    userId: '',
    holderName: '',
    holderEmail: '',
    qrCode: '',
    invitation: undefined,
    listing: undefined,
  };
}

export interface ConfirmationReadModel {
  order: Order;
  orderItems: OrderItem[];
  tickets: Ticket[];
  eventDetail: EventDetail | null;
}

@Injectable({
  providedIn: 'root',
})
export class CheckoutRepository {
  private readonly database = inject(MockDatabase);
  private readonly auth = inject(MockAuth);

  private async write<T>(
    apply: (
      actions: Awaited<ReturnType<typeof loadOrderActions>>,
      state: MockDatabaseState,
      userId: string,
    ) => T,
  ): Promise<T> {
    const userId = this.auth.currentUser().id;
    const actions = await loadOrderActions();
    return this.database.transaction(() => {
      if (!this.auth.hasRole('consumer') || this.auth.currentUser().id !== userId)
        throw new Error('Comprueba tu cuenta de comprador.');
      let result!: T;
      this.database.update((state) => {
        result = apply(actions, state, userId);
      });
      return clone(result);
    });
  }

  createOrder(input: CreateOrderInput): Promise<Order> {
    return this.write((actions, state, userId) => actions.createPendingOrder(state, userId, input));
  }

  payOrder(input: PayOrderInput): Promise<{ order: Order; tickets: Ticket[] }> {
    return this.write((actions, state, userId) => {
      const { order, tickets } = actions.applyDemoPayment(state, userId, input);
      return { order, tickets: tickets.map((t) => receiptTicket(t, userId)) };
    });
  }

  async getConfirmation(orderId: string): Promise<ConfirmationReadModel | null> {
    const userId = this.auth.currentUser().id;
    await mockReadDelay();

    const state = this.database.state();
    const order = state.orders.find((candidate) => candidate.id === orderId);

    if (
      !order ||
      order.userId !== userId ||
      this.auth.currentUser().id !== userId ||
      !this.auth.hasRole('consumer')
    ) {
      return null;
    }

    const event = state.events.find((candidate) => candidate.id === order.eventId);
    const venue = event
      ? state.venues.find((candidate) => candidate.id === event.venueId)
      : undefined;
    const organizer = event
      ? state.organizers.find((candidate) => candidate.id === event.organizerId)
      : undefined;
    const eventDetail =
      event && venue && organizer
        ? {
            event,
            venue,
            organizer,
            ticketTypes: state.ticketTypes.filter((ticketType) => ticketType.eventId === event.id),
          }
        : null;

    return clone({
      order,
      orderItems: state.orderItems.filter((item) => item.orderId === order.id),
      tickets: state.tickets
        .filter((ticket) => ticket.orderId === order.id)
        .map((t) => receiptTicket(t, userId)),
      eventDetail,
    });
  }
}
