import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { EventCategory, User } from '../../data-access/models';
import { normalizeSearch } from '../../shared/search/normalize-search';

@Injectable({ providedIn: 'root' })
export class DiscoveryPreferences {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  readonly buyer = computed(() => (this.auth.hasRole('consumer') ? this.auth.currentUser() : null));
  readonly interests = computed(() => new Set(this.buyer()?.interests));
  readonly city = computed(() => this.buyer()?.preferredCity ?? '');
  readonly recent = computed(() => this.buyer()?.recentSearches ?? []);
  readonly persisted = this.db.lastSavePersisted;
  preferCity(city: string) {
    this.update((user) => {
      if (city) user.preferredCity = city;
      else delete user.preferredCity;
    });
  }
  toggle(category: EventCategory) {
    this.update((user) => {
      const chosen = new Set(user.interests);
      if (chosen.has(category)) chosen.delete(category);
      else chosen.add(category);
      user.interests = [...chosen];
    });
  }
  remember(query: string) {
    const value = query.trim().replace(/\s+/g, ' ');
    if (value.length < 2 || value.length > 80 || this.recent()[0] === value) return;
    this.update((user) => {
      user.recentSearches = [
        value,
        ...(user.recentSearches ?? []).filter((q) => normalizeSearch(q) !== normalizeSearch(value)),
      ].slice(0, 5);
    });
  }
  clear() {
    this.update((user) => (user.recentSearches = []));
  }
  private update(change: (user: User) => void) {
    this.db.refreshFromStorage();
    const buyer = this.buyer();
    if (!buyer) return;
    this.db.update((state) => {
      const user = state.users.find((u) => u.id === buyer.id && u.role === 'consumer');
      if (user) change(user);
    });
  }
}
