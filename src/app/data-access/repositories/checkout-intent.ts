import type { CreateOrderInput, Order, PayOrderInput, TicketType } from '../models';
import type { CheckoutTotals } from '../pricing/checkout-pricing';

export interface CheckoutIntent extends CreateOrderInput, Omit<PayOrderInput, 'orderId'> {
  attemptId: string;
  quote: CheckoutTotals & { unitPrices: Record<string, number> };
}

export class InventoryChanged extends Error {}

export class QuoteChanged extends Error {
  constructor(readonly ticketTypes: TicketType[]) {
    super('Cambiaron las tarifas. Revisa el nuevo total antes de pagar.');
  }
}

export class ReferenceConflict extends Error {
  constructor() {
    super(
      'Esa referencia ya está registrada para este evento y método de pago. Revisa la orden antes de continuar.',
    );
  }
}

// Older demo versions could persist a direct order before recording any payment.
export function interrupted(order: Order) {
  return (
    order.status === 'pending' &&
    !order.queuePassId &&
    !order.paymentMethod &&
    !order.paymentReference
  );
}

export function previousCheckout(
  orders: Order[],
  userId: string,
  eventId: string,
  attemptId?: string,
) {
  const own = (o: Order) => o.userId === userId && o.eventId === eventId;
  return (
    (attemptId
      ? orders.find((o) => own(o) && o.checkoutAttempt === attemptId && o.status !== 'failed')
      : undefined) ?? orders.find((o) => own(o) && interrupted(o))
  );
}
