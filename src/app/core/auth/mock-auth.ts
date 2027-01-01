import { computed, inject, Injectable, signal } from '@angular/core';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { User, UserRole } from '../../data-access/models';
import { demoEnabled } from '../demo/mode';
import { DEFAULT_ROUTE_BY_ROLE } from './role-routes';

// A signed-out session never borrows a buyer's saved profile or purchases.
const visitor: User = {
  id: 'visitor',
  role: 'visitor',
  name: 'Visitante',
  email: '',
  createdAt: '',
  updatedAt: '',
};

@Injectable({
  providedIn: 'root',
})
export class MockAuth {
  private readonly database = inject(MockDatabase);
  readonly demo = demoEnabled;
  private readonly storageKey = 'bolexa.current-user-id.v1';
  private readonly currentUserId = signal(this.loadUserId());

  readonly demoUsers = computed(() =>
    this.demo
      ? this.database
          .state()
          .users.filter((user) => user.role !== 'admin' && user.role !== 'visitor')
      : [],
  );
  readonly currentUser = computed(() => this.findCurrentUser());
  readonly initials = computed(() =>
    this.currentUser()
      .name.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase(),
  );
  readonly currentRole = computed(() => this.currentUser().role);
  readonly currentOrganizerId = computed(() => {
    const user = this.currentUser();

    return user.role === 'organizer' ? (user.organizerId ?? null) : null;
  });
  readonly currentScannerUserId = computed(() => {
    const user = this.currentUser();

    return user.role === 'scanner' ? user.id : null;
  });

  hasRole(role: UserRole): boolean {
    return this.currentRole() === role;
  }

  defaultRouteForRole(role: UserRole): string {
    return DEFAULT_ROUTE_BY_ROLE[role];
  }

  async saveBuyerProfile(
    readDraft: () =>
      | (Pick<User, 'name' | 'email' | 'phone'> & NonNullable<User['purchasePreferences']>)
      | null,
  ): Promise<boolean | null> {
    const id = this.currentUser().id;
    // Resolve the draft against the refreshed profile. A conflicting field
    // leaves the editor open so the buyer can choose which value to keep.
    const saved = await this.database.transaction((update) => {
      if (this.currentUser().id !== id || !this.hasRole('consumer')) return false;
      const draft = readDraft();
      if (!draft || this.isEmailTaken(draft.email)) return false;
      update((state) => {
        const buyer = state.users.find((u) => u.id === id)!;
        buyer.name = draft.name.trim();
        buyer.email = draft.email.trim();
        buyer.phone = draft.phone?.trim() || undefined;
        buyer.purchasePreferences = {
          prefillContact: draft.prefillContact,
          paymentMethod: draft.paymentMethod,
        };
        buyer.updatedAt = new Date().toISOString();
      });
      return true;
    });
    return saved ? this.database.lastSavePersisted() : null;
  }

  isEmailTaken(email: string): boolean {
    return this.database
      .state()
      .users.some(
        (u) =>
          u.id !== this.currentUser().id && u.email.toLowerCase() === email.trim().toLowerCase(),
      );
  }

  switchUser(userId: string): void {
    if (
      !this.demo ||
      (userId !== visitor.id && !this.demoUsers().some((user) => user.id === userId))
    ) {
      return;
    }

    this.currentUserId.set(userId);
    this.persistUserId(userId);
  }

  switchRole(role: UserRole): void {
    const user = this.database.state().users.find((candidate) => candidate.role === role);

    if (user) {
      this.switchUser(user.id);
    }
  }

  private findCurrentUser(): User {
    if (this.currentUserId() === visitor.id) return visitor;
    return this.demoUsers().find((user) => user.id === this.currentUserId()) ?? visitor;
  }

  canRestoreAccount(): boolean {
    return this.database.lastSavePersisted() && this.currentUser().id === this.loadUserId();
  }

  private loadUserId(): string {
    if (!this.demo) return visitor.id;
    try {
      // The demo keeps its historical sample buyer on direct links without a selection.
      return sessionStorage.getItem(this.storageKey) ?? 'user-andrea';
    } catch {
      return 'user-andrea';
    }
  }

  private persistUserId(userId: string): void {
    try {
      sessionStorage.setItem(this.storageKey, userId);
    } catch {
      // Auth is mocked; persistence is not critical for the demo.
    }
  }
}
