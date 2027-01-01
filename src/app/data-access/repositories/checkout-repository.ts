import { releaseOrderHold } from '../payment-review';
import { MockAuth } from '../../core/auth/mock-auth';
import { inject, Injectable, isDevMode } from '@angular/core';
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
import { type CheckoutIntent, previousCheckout, interrupted } from './checkout-intent';
import { clone, mockDelay, mockReadDelay, nowIso } from '../mock/mock-helpers';

// Keep simulated latency in development only. The inventory lock still covers the full write.
async function loadOrderActions() {
  const [actions] = await Promise.all([
    import('./order-fulfillment').catch(() => {
      throw new Error(
        'No se pudo cargar el módulo de compra. Recarga la página e inténtalo de nuevo.',
      );
    }),
    isDevMode() ? mockDelay() : undefined,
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

  constructor() {
    void this.database.prepareStorage();
  }

  private async write<T>(
    apply: (
      actions: Awaited<ReturnType<typeof loadOrderActions>>,
      state: MockDatabaseState,
      userId: string,
    ) => T,
  ): Promise<T> {
    const userId = this.auth.currentUser().id;
    const assertCurrent = this.database.sessionGuard();
    const actions = await loadOrderActions();
    assertCurrent();
    return this.database.transaction((update) => {
      if (!this.auth.hasRole('consumer') || this.auth.currentUser().id !== userId)
        throw new Error('Comprueba tu cuenta de comprador.');
      let result!: T;
      update((state) => {
        result = apply(actions, state, userId);
      });
      return clone(result);
    });
  }

  readonly persisted = this.database.lastSavePersisted;

  previous(eventId: string, attemptId?: string): Order | undefined {
    const order = previousCheckout(
      this.database.state().orders,
      this.auth.currentUser().id,
      eventId,
      attemptId,
    );
    return order && clone(order);
  }

  placeOrder(input: CheckoutIntent): Promise<Order> {
    return this.write((actions, state, userId) => actions.placeDemoOrder(state, userId, input));
  }

  cancelInterrupted(orderId: string): Promise<void> {
    return this.write((_, state, userId) => {
      const order = state.orders.find((o) => o.id === orderId && o.userId === userId);
      if (!order || !interrupted(order)) throw new Error('La orden cambió. Actualiza su estado.');
      releaseOrderHold(state, order);
      order.status = 'cancelled';
      order.updatedAt = nowIso();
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
