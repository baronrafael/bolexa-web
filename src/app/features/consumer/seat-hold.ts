import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { MockDatabase, type UpdateDraft } from '../../data-access/mock/mock-database';
import { MockAuth } from '../../core/auth/mock-auth';
import { queuePassFor } from '../../data-access/event-availability';
import type { Seats } from '../../data-access/seating';

const fallback = crypto.randomUUID();
function tabKey() {
  try {
    const key = 'bolexa.seat-tab';
    const id = sessionStorage.getItem(key) ?? fallback;
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return fallback;
  }
}

@Injectable()
export class SeatHoldService {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  private readonly tab = tabKey();
  private readonly eventId = signal('');
  private readonly now = signal(Date.now());
  private readonly expected = signal(false);
  readonly notice = signal('');
  readonly id = computed(() => [this.tab, this.auth.currentUser().id, this.eventId()].join(':'));
  private readonly mine = computed(() =>
    this.db.state().seatHolds?.find((h) => h.id === this.id()),
  );
  readonly remaining = computed(() =>
    this.expected() ? Math.max(0, Math.ceil(((this.mine()?.expires ?? 0) - this.now()) / 1000)) : 0,
  );
  readonly expired = computed(() => this.expected() && !this.remaining());
  readonly time = computed(() => {
    const n = this.remaining();
    return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  });
  readonly blocked = computed(() => {
    const blocked: Seats = {};
    for (const h of this.db.state().seatHolds ?? []) {
      if (h.id === this.id() || h.eventId !== this.eventId() || h.expires <= this.now()) continue;
      for (const [id, codes] of Object.entries(h.seats))
        (blocked[id] ??= []).push(...(codes ?? []));
    }
    return blocked;
  });
  constructor() {
    const hasHolds = computed(() =>
      this.db
        .state()
        .seatHolds?.some((hold) => hold.eventId === this.eventId() && hold.expires > this.now()),
    );
    effect((onCleanup) => {
      if (!hasHolds()) return;
      this.now.set(Date.now());
      const timer = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(timer));
    });
  }
  async open(eventId: string, seats: Seats) {
    this.eventId.set(eventId);
    this.expected.set(false);
    this.notice.set('');
    if (!Object.values(seats).some((list) => list?.length)) {
      if (this.mine()) await this.reserve({});
      return {};
    }
    return (await this.reserve(seats, true)) ? seats : {};
  }
  reserve(seats: Seats, restoring = false) {
    const id = this.id();
    return this.db.transaction(
      (update) => id === this.id() && this.commit(update, seats, restoring),
    );
  }
  private commit(update: UpdateDraft, seats: Seats, restoring: boolean) {
    const now = Date.now();
    this.now.set(now);
    this.notice.set('');
    const active = Object.entries(seats).filter(([, list]) => list?.length);
    if (active.length) {
      try {
        queuePassFor(this.db.state(), this.eventId(), this.auth.currentUser().id);
      } catch (error) {
        this.notice.set((error as Error).message);
        return false;
      }
    }
    const previous = this.mine();
    const blocked = this.blocked();
    for (const [id, codes] of active) {
      const sold = this.db.state().ticketTypes.find((t) => t.id === id)?.soldSeats;
      if (codes?.some((code) => blocked[id]?.includes(code) || sold?.includes(code))) {
        this.notice.set('Una butaca ya no está disponible. Elige otra ubicación.');
        return false;
      }
    }
    const hold = {
      id: this.id(),
      eventId: this.eventId(),
      userId: this.auth.currentUser().id,
      seats,
      expires: previous && (previous.expires > now || restoring) ? previous.expires : now + 600000,
    };
    this.expected.set(active.length > 0);
    if (!previous && !active.length) return true;
    update((state) => {
      state.seatHolds = (state.seatHolds ?? []).filter((h) => h.id !== hold.id && h.expires > now);
      if (active.length) state.seatHolds.push(hold);
    });
    return true;
  }
  canPay() {
    this.now.set(Date.now());
    return !this.expired();
  }
}
