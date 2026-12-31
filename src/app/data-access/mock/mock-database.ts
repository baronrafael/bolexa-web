import { expireSeatReviews, nextReviewDeadline } from '../payment-review';
import { computed, DestroyRef, effect, Injectable, signal } from '@angular/core';
import { MockDatabaseState } from '../models';
import { paidSalesByType } from '../paid-sales';
import { guestBuyer, createInitialMockDatabase, refreshDemoDates } from './mock-data';
import { deviceStore, initialDemo, releaseDevice, snapshotKey } from './demo-storage';
import { clone } from './mock-helpers';

@Injectable({
  providedIn: 'root',
})
export class MockDatabase {
  private pending = Promise.resolve();
  private generation = 0;
  private readonly persisted = signal(initialDemo.available);
  readonly locked = signal(initialDemo.locked);
  private readonly stateSignal = signal<MockDatabaseState>(this.loadInitialState());
  readonly lastSavePersisted = this.persisted.asReadonly();
  readonly state = this.stateSignal.asReadonly();
  readonly paidSales = computed(() => paidSalesByType(this.state()));

  constructor(destroyRef?: DestroyRef) {
    if (!destroyRef || typeof window === 'undefined') return;
    const sync = (event: StorageEvent) => {
      if (event.key !== snapshotKey && event.key !== null) return;
      if (!event.newValue) this.reset(false);
      else void this.refreshFromStorage();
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

  async refreshFromStorage() {
    // Synchronous callers may start another update while the read is waiting.
    // Never let an earlier snapshot replace a newer change.
    const revision = this.pending;
    await revision;
    if (revision !== this.pending || !this.lastSavePersisted() || typeof window === 'undefined')
      return;
    try {
      const raw = localStorage.getItem(snapshotKey);
      if (!raw) return;
      const state = await (await deviceStore()).restore(raw);
      if (revision !== this.pending || raw !== localStorage.getItem(snapshotKey)) return;
      if (!state) this.reset();
      else if (JSON.stringify(state) !== JSON.stringify(this.state())) this.stateSignal.set(state);
    } catch {
      this.persisted.set(false);
    }
  }

  // Include the durable write in the lock so two tabs cannot sell the same inventory.
  async transaction<T>(commit: () => T): Promise<T> {
    const run = async () => {
      await this.refreshFromStorage();
      const result = commit();
      await this.pending;
      return result;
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

  reset(clear = true): MockDatabaseState {
    this.generation++;
    this.locked.set(false);
    this.pending = releaseDevice(clear).catch(() => this.persisted.set(false));
    const nextState = createInitialMockDatabase();
    this.stateSignal.set(nextState);
    if (clear && typeof window !== 'undefined') {
      try {
        localStorage.removeItem(snapshotKey);
        this.persisted.set(true);
      } catch {
        this.persisted.set(false);
      }
    }
    return clone(nextState);
  }

  async whenSaved() {
    await this.pending;
    return this.lastSavePersisted();
  }

  async prepareStorage() {
    this.checkStorage();
    if (!this.persisted()) return;
    try {
      await (await deviceStore()).ready();
      await this.pending;
    } catch {
      this.persisted.set(false);
    }
  }

  checkStorage(): void {
    if (typeof window !== 'undefined' && this.persisted()) {
      // A storage read can work even when writes are blocked or the quota is full.
      try {
        const key = snapshotKey + '.probe';
        if (localStorage.getItem(key) !== null) return;
        localStorage.setItem(key, '1');
        localStorage.removeItem(key);
      } catch {
        this.persisted.set(false);
      }
    }
  }

  private loadInitialState(): MockDatabaseState {
    const state = initialDemo.state;
    initialDemo.state = null;
    if (!state) {
      const demo = createInitialMockDatabase();
      // An unreadable snapshot may contain transfers and revoked passes.
      // Never reissue the seed tickets in its place.
      if (this.locked()) return { ...demo, orders: [], orderItems: [], tickets: [], checkIns: [] };
      return demo;
    }
    const guest = guestBuyer();
    if (!state.users.some((u) => u.id === guest.id || u.email.toLowerCase() === guest.email))
      state.users.push(guest);
    // Older demos displayed this layout directly in the event page.
    const festival = state.events.find((e) => e.id === 'event-caracas-music-fest');
    if (festival) festival.requiresQueue ??= true;
    if (festival?.venueId === 'venue-terraza-ccct' && festival.zoneOrder === undefined)
      festival.zoneOrder = ['tt-cmf-vip', 'tt-cmf-general'];
    if (refreshDemoDates(state)) this.persist(state);
    return state;
  }

  private persist(state: MockDatabaseState): void {
    this.checkStorage();
    if (!this.persisted() || typeof window === 'undefined') return;
    const generation = this.generation;
    // The first save can include opening IndexedDB. Warn only during that short
    // window, before the data is durable. In-app navigation stays available.
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', guard);
    this.pending = this.pending
      .then(async () => {
        let raw: string;
        try {
          if (generation !== this.generation) return;
          raw = await (await deviceStore()).seal(state);
        } finally {
          window.removeEventListener('beforeunload', guard);
        }
        if (generation === this.generation) localStorage.setItem(snapshotKey, raw);
      })
      .catch(() => this.persisted.set(false));
  }
}
