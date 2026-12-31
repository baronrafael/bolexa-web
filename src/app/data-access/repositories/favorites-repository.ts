import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
@Injectable({ providedIn: 'root' })
export class FavoritesRepository {
  private readonly auth = inject(MockAuth);
  private readonly db = inject(MockDatabase);
  readonly ids = computed(() => {
    const user = this.auth.currentUser();
    return new Set(user.role === 'consumer' ? user.favoriteEventIds : []);
  });
  readonly persisted = this.db.lastSavePersisted;
  stateFor(id: string): boolean | null {
    return this.auth.hasRole('consumer') ? this.ids().has(id) : null;
  }
  toggle(id: string) {
    const user = this.auth.currentUser();
    if (user.role !== 'consumer') return;
    const adding = !this.ids().has(id);
    return this.db.modify((state) => {
      const buyer = state.users.find((u) => u.id === user.id && u.role === 'consumer');
      if (!buyer) return;
      const ids = new Set(buyer.favoriteEventIds);
      if (adding) ids.add(id);
      else ids.delete(id);
      buyer.favoriteEventIds = [...ids];
    });
  }
}
