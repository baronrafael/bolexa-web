import { expireSeatReviews, nextReviewDeadline } from '../payment-review';
import { computed, DestroyRef, effect, Injectable, signal } from '@angular/core';
import { MockDatabaseState } from '../models';
import { paidSalesByType } from '../paid-sales';
import { guestBuyer, createInitialMockDatabase, refreshDemoDates } from './mock-data';
import { clone } from './mock-helpers';

@Injectable({
  providedIn: 'root',
})
export class MockDatabase {
  private readonly storageKey = 'bolexa.mock-db.v1';
  private readonly persisted = signal(true);
  private readonly stateSignal = signal<MockDatabaseState>(this.loadInitialState());
  readonly lastSavePersisted = this.persisted.asReadonly();
  readonly state = this.stateSignal.asReadonly();
  readonly paidSales = computed(() => paidSalesByType(this.state()));

  constructor(destroyRef?: DestroyRef) {
    if (!destroyRef || typeof window === 'undefined') return;
    const sync = (event: StorageEvent) => {
      if (event.key === this.storageKey && event.newValue) this.refreshFromStorage();
    };
    window.addEventListener('storage', sync);
    // Recheck under the same lock as payment and approval, including after a suspended tab wakes.
    const expire = () => {
      if (nextReviewDeadline(this.state()) > Date.now()) return;
      void this.transaction(() => {
        if (nextReviewDeadline(this.state()) <= Date.now()) this.update();
      });
    };
    effect((onCleanup) => {
      const due = nextReviewDeadline(this.state());
      if (!Number.isFinite(due)) return;
      const timeout = setTimeout(expire, Math.max(0, due - Date.now()));
      onCleanup(() => clearTimeout(timeout));
    });
    window.addEventListener('pageshow', expire);
    document.addEventListener('visibilitychange', expire);
    destroyRef.onDestroy(() => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', expire);
      document.removeEventListener('visibilitychange', expire);
    });
  }

  refreshFromStorage(): void {
    if (!this.lastSavePersisted()) return;
    const saved = this.readFromStorage();
    if (
      saved &&
      Array.isArray(saved.tickets) &&
      Array.isArray(saved.events) &&
      JSON.stringify(saved) !== JSON.stringify(this.state())
    )
      this.stateSignal.set(saved);
  }

  // Refresh inside the lock so another tab cannot sell the same inventory
  // between the availability check and the synchronous write.
  async transaction<T>(commit: () => T): Promise<T> {
    const run = () => {
      this.refreshFromStorage();
      return commit();
    };
    return typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('bolexa-demo-inventory', run)
      : run();
  }

  snapshot(): MockDatabaseState {
    return clone(this.stateSignal());
  }

  update(mutator?: (state: MockDatabaseState) => void): MockDatabaseState {
    const nextState = this.snapshot();

    expireSeatReviews(nextState, Date.now());
    mutator?.(nextState);
    this.stateSignal.set(nextState);
    this.persist(nextState);

    return clone(nextState);
  }

  reset(): MockDatabaseState {
    const nextState = createInitialMockDatabase();

    this.stateSignal.set(nextState);
    this.persist(nextState);

    return clone(nextState);
  }

  checkStorage(): void {
    if (typeof window !== 'undefined' && this.persisted()) {
      // A storage read can work even when writes are blocked or the quota is full.
      try {
        const key = this.storageKey + '.probe';
        if (localStorage.getItem(key) !== null) return;
        localStorage.setItem(key, '1');
        localStorage.removeItem(key);
      } catch {
        this.persisted.set(false);
      }
    }
  }

  private loadInitialState(): MockDatabaseState {
    const savedState = this.readFromStorage();

    if (savedState && refreshDemoDates(savedState)) this.persist(savedState);
    return savedState ?? createInitialMockDatabase();
  }

  private readFromStorage(): MockDatabaseState | null {
    try {
      if (typeof localStorage === 'undefined') {
        return null;
      }

      const rawState = localStorage.getItem(this.storageKey);

      if (!rawState) return null;
      const state = JSON.parse(rawState) as MockDatabaseState;
      const guest = guestBuyer();
      if (!state.users.some((u) => u.id === guest.id || u.email.toLowerCase() === guest.email))
        state.users.push(guest);
      // Older demos displayed this layout directly in the event page.
      const festival = state.events.find((e) => e.id === 'event-caracas-music-fest');
      if (festival) festival.requiresQueue ??= true;
      if (festival?.venueId === 'venue-terraza-ccct' && festival.zoneOrder === undefined)
        festival.zoneOrder = ['tt-cmf-vip', 'tt-cmf-general'];
      return state;
    } catch {
      return null;
    }
  }

  private persist(state: MockDatabaseState): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, JSON.stringify(state));
        this.persisted.set(true);
      } else {
        this.persisted.set(false);
      }
    } catch {
      this.persisted.set(false);
    }
  }
}
