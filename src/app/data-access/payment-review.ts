import type { MockDatabaseState, Order } from './models';

export function needsReview(order: Order) {
  return order.status === 'manual_review' || !!order.paymentCheckPending;
}

export function releaseOrderHold(state: MockDatabaseState, order: Order) {
  if (order.holdId)
    state.seatHolds = state.seatHolds?.filter(
      (h) => h.id !== order.holdId || h.eventId !== order.eventId || h.userId !== order.userId,
    );
}

// A seat is held only until its original deadline, even if payment verification takes longer.
export function nextReviewDeadline(state: MockDatabaseState) {
  let next = Infinity;
  for (const order of state.orders) {
    if (order.status === 'manual_review' && order.holdExpires != null) {
      next = Math.min(next, order.holdExpires);
    }
  }
  return next;
}

export function expireSeatReviews(state: MockDatabaseState, now: number) {
  for (const order of state.orders) {
    if (order.status !== 'manual_review' || order.holdExpires == null || order.holdExpires > now)
      continue;
    order.status = 'expired';
    order.paymentCheckPending = true;
    order.updatedAt = new Date(order.holdExpires).toISOString();
    releaseOrderHold(state, order);
  }
}
