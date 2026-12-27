import { inject, Injectable } from '@angular/core';
import { CreateOrderInput, EventDetail, Order, OrderItem, PayOrderInput, Ticket } from '../models';
import { MockDatabase } from '../mock/mock-database';
import { clone, createMockId, mockDelay, mockReadDelay, nowIso } from '../mock/mock-helpers';
import { calculateOrderTotals } from '../pricing/checkout-pricing';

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

  async createOrder(input: CreateOrderInput): Promise<Order> {
    const { validateSelection } = await loadOrderActions();

    return this.database.transaction(() => {
      const state = this.database.state();
      const ticketTypes = validateSelection(
        state,
        input.eventId,
        input.items,
        input.holdId,
        input.userId,
      );
      const totals = calculateOrderTotals(
        ticketTypes.map(({ item, ticketType }) => ({
          currency: ticketType.currency,
          quantity: item.quantity,
          unitPrice: ticketType.price,
        })),
      );
      const now = nowIso();
      const orderId = createMockId('order');
      const order: Order = {
        id: orderId,
        holdId: input.holdId,
        userId: input.userId,
        eventId: input.eventId,
        buyerName: input.buyerName?.trim() || undefined,
        buyerEmail: input.buyerEmail?.trim() || undefined,
        buyerPhone: input.buyerPhone?.trim() || undefined,
        status: 'pending',
        subtotal: totals.subtotal,
        fees: totals.fees,
        total: totals.total,
        currency: totals.currency,
        createdAt: now,
        updatedAt: now,
      };

      this.database.update((nextState) => {
        nextState.orders.push(order);
        for (const { item, ticketType } of ticketTypes) {
          nextState.orderItems.push({
            id: createMockId('order_item'),
            orderId,
            ticketTypeId: ticketType.id,
            quantity: item.quantity,
            seats: item.seats?.slice(),
            unitPrice: ticketType.price,
            currency: ticketType.currency,
            createdAt: now,
          });
        }
      });

      return clone(order);
    });
  }

  async payOrder(input: PayOrderInput): Promise<{ order: Order; tickets: Ticket[] }> {
    const { validateSelection, fulfillOrder } = await loadOrderActions();

    return this.database.transaction(() => {
      let paidOrder: Order | undefined;
      let issuedTickets: Ticket[] = [];

      this.database.update((state) => {
        const order = state.orders.find((candidate) => candidate.id === input.orderId);

        if (!order) {
          throw new Error('Order not found.');
        }

        if (order.status === 'paid') {
          issuedTickets = fulfillOrder(state, order);
        } else {
          if (order.status !== 'pending') throw new Error('Esta orden ya fue procesada.');
          order.paymentMethod = input.paymentMethod;
          order.paymentReference = input.paymentReference;
          if (input.result === 'approved') issuedTickets = fulfillOrder(state, order);
          else {
            if (input.result === 'manual_review') {
              validateSelection(
                state,
                order.eventId,
                state.orderItems.filter((line) => line.orderId === order.id),
                order.holdId,
                order.userId,
              );
            }
            order.status = input.result;
            order.updatedAt = nowIso();
          }
          if (order.holdId && input.result !== 'failed')
            state.seatHolds = state.seatHolds?.filter((h) => h.id !== order.holdId);
        }
        paidOrder = order;
      });

      if (!paidOrder) {
        throw new Error('Order not found.');
      }

      return {
        order: clone(paidOrder),
        tickets: clone(issuedTickets),
      };
    });
  }

  async getConfirmation(orderId: string): Promise<ConfirmationReadModel | null> {
    await mockReadDelay();

    const state = this.database.state();
    const order = state.orders.find((candidate) => candidate.id === orderId);

    if (!order) {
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
      tickets: state.tickets.filter((ticket) => ticket.orderId === order.id),
      eventDetail,
    });
  }
}
