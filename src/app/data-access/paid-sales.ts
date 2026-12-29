import type { MockDatabaseState } from './models';

// Inventory also includes seats held outside paid orders in the demo.
export function paidSalesByType({
  orders,
  orderItems,
}: Pick<MockDatabaseState, 'orders' | 'orderItems'>) {
  const paid = new Set(orders.filter((order) => order.status === 'paid').map((order) => order.id));
  const quantities = new Map<string, number>();
  const revenues = new Map<string, number>();
  for (const { orderId, ticketTypeId, quantity, unitPrice } of orderItems) {
    if (!paid.has(orderId)) continue;
    quantities.set(ticketTypeId, (quantities.get(ticketTypeId) ?? 0) + quantity);
    revenues.set(ticketTypeId, (revenues.get(ticketTypeId) ?? 0) + unitPrice * quantity);
  }
  return { quantities, revenues };
}
