import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { transferable } from '../ticket-state';

// The header needs identities and read state, not the full message list or transfer actions.
@Injectable({ providedIn: 'root' })
export class NoticeIndex {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);

  hasIncoming(userId: string) {
    const state = this.db.state();
    return state.tickets.some(
      (t) => t.invitation?.recipientId === userId && transferable(state, t),
    );
  }

  readonly rows = computed(() => {
    const user = this.auth.currentUser();
    if (user.role !== 'consumer') return [];
    const state = this.db.state();
    const mine = (row: { userId: string }) => row.userId === user.id;
    const read = new Set(state.readNotices?.[user.id]);
    return [
      ...(state.incidents ?? [])
        .filter(mine)
        .map((issue) => ({ id: 'case/' + issue.id + '/' + issue.steps.length, issue })),
      ...state.orders
        .filter(mine)
        .map((order) => ({ id: 'order/' + order.id + '/' + order.status, order })),
      ...(state.buyerUpdates ?? [])
        .filter(mine)
        .map((update) => ({ id: 'update/' + update.id, update })),
      ...state.tickets
        .filter((t) => t.invitation?.recipientId === user.id && transferable(state, t))
        .map((invite) => ({ id: 'invite/' + invite.invitation!.id, invite })),
    ].map((row) => ({ ...row, read: read.has(row.id) }));
  });
  readonly unread = computed(() => this.rows().filter((row) => !row.read).length);
}
