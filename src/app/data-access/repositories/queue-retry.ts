import { queuePassFor } from '../event-availability';
import { createMockId } from '../mock/mock-helpers';
import type { MockDatabaseState, Order } from '../models';

// Only a closed, unpaid attempt may be retried, always within its original window.
export function releaseUnpaidTurn(state: MockDatabaseState, order: Order) {
  if (!order.queuePassId || (order.status !== 'failed' && order.status !== 'cancelled')) return;
  const pass = queuePassFor(state, order.eventId, order.userId, order);
  if (pass) {
    pass.id = createMockId('pass');
    delete pass.orderId;
  }
}
