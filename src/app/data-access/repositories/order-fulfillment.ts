import { formatDateEsVe } from '../../shared/formatting/formatters';
import { appLabels } from '../../core/content/app-labels';
import { calculateOrderTotals } from '../pricing/checkout-pricing';
import { validSeats } from '../seating';
import { CreateOrderInput, MockDatabaseState, Order, PayOrderInput, Ticket } from '../models';
import {
  type CheckoutIntent,
  previousCheckout,
  QuoteChanged,
  ReferenceConflict,
} from './checkout-intent';
import { releaseUnpaidTurn } from './queue-retry';
import { isOnSale, availableQuantity, queuePassFor } from '../event-availability';
import { createMockId, nowIso } from '../mock/mock-helpers';

function validatePayment(input: PayOrderInput) {
  if (
    !Object.hasOwn(appLabels.checkout.paymentMethods, input.paymentMethod) ||
    !['approved', 'failed', 'manual_review'].includes(input.result)
  )
    throw new Error('Pago de prueba inválido.');
}

export function validateSelection(
  state: MockDatabaseState,
  eventId: string,
  items: readonly { ticketTypeId: string; quantity: number; seats?: string[] }[],
  userId: string,
  holdId?: string,
) {
  if (!state.events.some((event) => event.id === eventId && isOnSale(event)))
    throw new Error('La venta de este evento ya no está disponible.');
  if (!items?.length || new Set(items.map((i) => i.ticketTypeId)).size !== items.length)
    throw new Error('Revisa los tipos de entrada seleccionados.');
  const now = Date.now();
  const holds = (state.seatHolds ?? []).filter((h) => h.eventId === eventId && h.expires > now);
  const own = holdId ? holds.find((h) => h.id === holdId && h.userId === userId) : undefined;
  const selected = items.map((item) => {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1)
      throw new Error('Selecciona una cantidad válida.');
    const ticketType = state.ticketTypes.find(
      (t) => t.id === item.ticketTypeId && t.eventId === eventId,
    );
    if (
      ticketType?.status === 'active' &&
      ticketType.saleStartsAt &&
      Date.parse(ticketType.saleStartsAt) > now
    )
      throw new Error(
        'La venta de esta entrada comienza el ' + formatDateEsVe(ticketType.saleStartsAt) + '.',
      );
    if (
      !ticketType ||
      ticketType.status !== 'active' ||
      (ticketType.saleStartsAt && !Number.isFinite(Date.parse(ticketType.saleStartsAt))) ||
      (ticketType.saleEndsAt && !(Date.parse(ticketType.saleEndsAt) > now))
    )
      throw new Error('Este tipo de entrada ya no está disponible.');
    if (availableQuantity(ticketType) < item.quantity)
      throw new Error('No quedan suficientes entradas. Actualiza la selección.');
    if (
      (item.seats !== undefined && !Array.isArray(item.seats)) ||
      !validSeats(ticketType, item.seats ?? [], item.quantity)
    )
      throw new Error('Revisa las butacas. Alguna ya no está disponible o cambió la distribución.');
    if (item.seats?.length) {
      const reserved = own?.seats[ticketType.id];
      if (
        !holdId ||
        !reserved ||
        reserved.length !== item.quantity ||
        !item.seats.every((code) => reserved.includes(code))
      )
        throw new Error('La reserva venció o cambió. Revisa tus butacas.');
      if (
        holds.some(
          (h) => h !== own && item.seats?.some((code) => h.seats[ticketType.id]?.includes(code)),
        )
      )
        throw new Error('Hay butacas reservadas. Elige otras ubicaciones.');
    }
    return { ticketType, item };
  });
  const seated = items.filter((item) => item.seats?.length);
  if (
    holdId !== undefined &&
    (!own ||
      !seated.length ||
      Object.values(own.seats).filter((codes) => codes?.length).length !== seated.length)
  )
    throw new Error('La reserva venció o cambió. Revisa tus butacas.');
  return { selected, hold: own };
}

function validatePendingOrder(state: MockDatabaseState, order: Order) {
  queuePassFor(state, order.eventId, order.userId, order);
  const checked = validateSelection(
    state,
    order.eventId,
    state.orderItems.filter((line) => line.orderId === order.id),
    order.userId,
    order.holdId,
  );
  if (checked.hold && checked.hold.expires !== order.holdExpires)
    throw new Error('La reserva venció o cambió. Revisa tus butacas.');
  return checked;
}

export function releaseOrderHold(state: MockDatabaseState, order: Order) {
  if (order.holdId)
    state.seatHolds = state.seatHolds?.filter(
      (h) => h.id !== order.holdId || h.eventId !== order.eventId || h.userId !== order.userId,
    );
}

export function createPendingOrder(
  state: MockDatabaseState,
  userId: string,
  input: CreateOrderInput,
  quote?: CheckoutIntent['quote'],
): Order {
  if (input.userId !== userId) throw new Error('Comprueba tu cuenta de comprador.');
  const pass = queuePassFor(state, input.eventId, userId);
  const { selected: ticketTypes, hold } = validateSelection(
    state,
    input.eventId,
    input.items,
    userId,
    input.holdId,
  );
  const totals = calculateOrderTotals(
    ticketTypes.map(({ item, ticketType }) => ({
      currency: ticketType.currency,
      quantity: item.quantity,
      unitPrice: ticketType.price,
    })),
  );
  if (
    quote &&
    (totals.currency !== quote.currency ||
      totals.total !== quote.total ||
      totals.subtotal !== quote.subtotal ||
      totals.fees !== quote.fees ||
      ticketTypes.some(({ ticketType: type }) => type.price !== quote.unitPrices[type.id]))
  ) {
    throw new QuoteChanged(state.ticketTypes.filter((type) => type.eventId === input.eventId));
  }
  const now = nowIso();
  const orderId = createMockId('order');
  const order: Order = {
    id: orderId,
    holdId: hold?.id,
    holdExpires: hold?.expires,
    userId,
    queuePassId: pass?.id,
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

  if (pass) pass.orderId = orderId;
  state.orders.push(order);
  for (const { item, ticketType } of ticketTypes) {
    state.orderItems.push({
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

  return order;
}

// Create and settle on the same draft. A reload can only see the state before or after it.
export function placeDemoOrder(
  state: MockDatabaseState,
  userId: string,
  input: CheckoutIntent,
): Order {
  if (!input.attemptId || input.userId !== userId)
    throw new Error('Comprueba tu cuenta de comprador.');
  const previous = previousCheckout(state.orders, userId, input.eventId, input.attemptId);
  if (previous) return previous;
  const order = createPendingOrder(state, userId, input, input.quote);
  order.checkoutAttempt = input.attemptId;
  return applyDemoPayment(state, userId, { ...input, orderId: order.id }).order;
}

// A demo reference is scoped to the event and payment channel. Real reconciliation
// requires a transaction ID verified by the provider, not a user-entered value.
function checkReference(state: MockDatabaseState, order: Order) {
  const normalize = (value?: string) => value?.replace(/\s+/g, '').toUpperCase();
  const reference = normalize(order.paymentReference);
  if (!reference) return;
  const claimed = state.orders.some(
    (o) =>
      o.id !== order.id &&
      o.eventId === order.eventId &&
      o.paymentMethod === order.paymentMethod &&
      (o.status === 'paid' || o.status === 'manual_review' || o.status === 'refunded') &&
      normalize(o.paymentReference) === reference,
  );
  if (claimed) throw new ReferenceConflict();
}

// Simulation only. The real service will receive a verified payment from the provider.
export function applyDemoPayment(state: MockDatabaseState, userId: string, input: PayOrderInput) {
  const order = state.orders.find((candidate) => candidate.id === input.orderId);
  if (!order || order.userId !== userId) throw new Error('Orden no disponible.');
  validatePayment(input);
  if (order.status === 'paid') return { order, tickets: fulfillOrder(state, order) };
  if (order.status !== 'pending') throw new Error('Esta orden ya fue procesada.');

  order.paymentMethod = input.paymentMethod;
  order.paymentReference = input.paymentReference?.trim();
  if (input.result === 'approved') return { order, tickets: fulfillOrder(state, order) };
  if (input.result === 'manual_review') {
    checkReference(state, order);
    const { hold } = validatePendingOrder(state, order);
    // A later selection in the same tab must not overwrite a review.
    if (hold) {
      hold.id = 'review:' + order.id;
      order.holdId = hold.id;
    }
  }
  order.status = input.result;
  if (input.result === 'failed') releaseUnpaidTurn(state, order);
  order.updatedAt = nowIso();
  return { order, tickets: [] };
}

export function fulfillOrder(state: MockDatabaseState, order: Order): Ticket[] {
  if (order.status === 'paid') return state.tickets.filter((t) => t.orderId === order.id);
  if (order.status !== 'pending' && order.status !== 'manual_review')
    throw new Error('La orden está cerrada.');
  checkReference(state, order);
  const { selected: selection } = validatePendingOrder(state, order);
  if (selection.some(({ ticketType }) => ticketType.currency !== order.currency))
    throw new Error('La moneda de la orden cambió.');
  const now = nowIso();
  releaseOrderHold(state, order);
  order.status = 'paid';
  order.updatedAt = now;
  const user = state.users.find((u) => u.id === order.userId);
  for (const { item, ticketType } of selection) {
    if (item.seats?.length) ticketType.soldSeats = [...(ticketType.soldSeats ?? []), ...item.seats];
    ticketType.quantitySold += item.quantity;
    ticketType.updatedAt = now;

    for (let index = 0; index < item.quantity; index += 1) {
      const ticketId = createMockId('ticket');
      state.tickets.push({
        id: ticketId,
        seat: item.seats?.[index],
        orderId: order.id,
        eventId: order.eventId,
        ticketTypeId: item.ticketTypeId,
        userId: order.userId,
        holderName: order.buyerName ?? user?.name ?? 'Invitado Bolexa',
        holderEmail: order.buyerEmail ?? user?.email ?? 'invitado@bolexa.example.com',
        qrCode: `BLX-${ticketId.toUpperCase()}`,
        status: 'valid',
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  return state.tickets.filter((t) => t.orderId === order.id);
}
