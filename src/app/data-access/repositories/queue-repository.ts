import { inject, Injectable } from '@angular/core';
import { EventsRepository } from './events-repository';
import { MockAuth } from '../../core/auth/mock-auth';
import { availableQuantity, isOnSale } from '../event-availability';
import { MockDatabase } from '../mock/mock-database';
import { releaseUnpaidTurn } from './queue-retry';
import { createMockId, nowIso } from '../mock/mock-helpers';
import type { MockDatabaseState, QueueEntry } from '../models';

// Compressed demo schedule. Only the sale service may issue these times in production.
const preSale = 10_000;
const step = 2_000;
const simulatedWait = 12 * step;
const claimWindow = 120_000;
const purchaseWindow = 600_000;

function waiting(entry: QueueEntry, now: number) {
  const start = Math.max(entry.opensAt, entry.joinedAt);
  if (now < entry.opensAt) return { phase: 'lobby', until: entry.opensAt } as const;
  if (now < entry.readyAt) {
    const ahead = Math.ceil((entry.readyAt - now) / step);
    return {
      phase: 'line',
      until: entry.readyAt,
      position: ahead + 1,
      total: Math.ceil((entry.readyAt - start) / step) + 1,
    } as const;
  }
  const until = entry.readyAt + claimWindow;
  return now < until ? ({ phase: 'ready', until } as const) : ({ phase: 'expired' } as const);
}

export function queueStatus(
  state: MockDatabaseState,
  eventId: string,
  userId: string,
  now: number,
) {
  const event = state.events.find((e) => e.id === eventId);
  if (!event?.requiresQueue || !isOnSale(event)) return { phase: 'closed' } as const;
  const owns = (row: { eventId: string; userId: string }) =>
    row.eventId === eventId && row.userId === userId;
  const pass = state.queuePasses?.find((p) => owns(p) && !p.archived);
  const order = pass?.orderId
    ? state.orders.find((o) => o.id === pass.orderId && owns(o))
    : undefined;
  if (order && order.status !== 'pending') return { phase: 'used', orderId: order.id } as const;
  const types = state.ticketTypes.filter((t) => t.eventId === eventId);
  if (!types.some((t) => availableQuantity(t) > 0)) {
    return {
      phase: types.some((t) => t.status === 'paused' && t.quantityTotal > t.quantitySold)
        ? 'paused'
        : 'sold',
    } as const;
  }
  if (pass) {
    if (now >= pass.expires) return { phase: 'expired' } as const;
    if (order) {
      // A reload may have interrupted the simulated two-step checkout before payment.
      if (now >= Date.parse(order.createdAt) + 10000)
        return { phase: 'interrupted', orderId: order.id, until: pass.expires } as const;
      return { phase: 'processing', until: pass.expires } as const;
    }
    if (pass.orderId || !pass.id || !Number.isFinite(pass.expires))
      return { phase: 'expired' } as const;
    return { phase: 'shopping', until: pass.expires } as const;
  }
  const entry = state.queueEntries?.find(owns);
  return entry ? waiting(entry, now) : ({ phase: 'welcome' } as const);
}

export type QueueAction = 'join' | 'claim' | 'leave' | 'cancelPending';

@Injectable({ providedIn: 'root' })
export class QueueRepository {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  private readonly events = inject(EventsRepository);

  event(key: 'id' | 'slug', value: string) {
    const event = this.db.state().events.find((e) => e[key] === value && isOnSale(e));
    return event ? this.events.toEventDetail(event) : null;
  }
  readonly persisted = this.db.lastSavePersisted;
  refresh() {
    this.db.refreshFromStorage();
  }

  status(eventId: string, now: number) {
    return queueStatus(this.db.state(), eventId, this.auth.currentUser().id, now);
  }

  async act(eventId: string, action: QueueAction) {
    const userId = this.auth.currentUser().id;
    return this.db.transaction(() => {
      if (!this.auth.hasRole('consumer') || this.auth.currentUser().id !== userId)
        throw new Error('Comprueba tu cuenta de comprador.');
      if (navigator.onLine === false) throw new Error('Espera a recuperar la conexión.');
      const now = Date.now();
      const state = this.db.state();
      const status = queueStatus(state, eventId, userId, now);
      const own = (row: { eventId: string; userId: string }) =>
        row.userId === userId && row.eventId === eventId;
      // Re-read inside the same lock as checkout. A stale tab cannot issue or renew a pass.
      if (action === 'join') {
        if (!['welcome', 'expired', 'used'].includes(status.phase)) return;
        const waiting = (state.queueEntries ?? []).filter(
          (e) => e.eventId === eventId && e.userId !== userId,
        );
        const opensAt = waiting[0]?.opensAt ?? now + preSale;
        const readyAt = Math.max(
          Math.max(opensAt, now) + simulatedWait,
          ...waiting.map((e) => e.readyAt + step),
        );
        this.db.update((s) => {
          s.queuePasses = s.queuePasses?.filter((p) => !own(p) || !!p.orderId);
          // Keep used grants for manual review while the next visit waits.
          s.queuePasses?.forEach((p) => {
            if (own(p)) p.archived = true;
          });
          s.queueEntries = (s.queueEntries ?? []).filter((e) => !own(e));
          s.queueEntries.push({ eventId, userId, joinedAt: now, opensAt, readyAt });
        });
      } else if (action === 'claim' && status.phase === 'ready') {
        this.db.update((s) => {
          s.queueEntries = s.queueEntries?.filter((e) => !own(e));
          (s.queuePasses ??= []).push({
            id: createMockId('pass'),
            userId,
            eventId,
            expires: now + purchaseWindow,
          });
        });
      } else if (action === 'cancelPending' && status.phase === 'interrupted') {
        this.db.update((s) => {
          const order = s.orders.find((o) => o.id === status.orderId && own(o));
          if (order?.status !== 'pending') return;
          order.status = 'cancelled';
          order.updatedAt = nowIso();
          releaseUnpaidTurn(s, order);
        });
      } else if (action === 'leave' && ['lobby', 'line', 'ready'].includes(status.phase)) {
        this.db.update((s) => {
          s.queueEntries = s.queueEntries?.filter((e) => !own(e));
        });
      }
    });
  }
}
