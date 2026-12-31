import { computed, inject, Injectable, signal } from '@angular/core';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { User, UserRole } from '../../data-access/models';
import { AppArea, DEFAULT_ROUTE_BY_ROLE } from './role-routes';

@Injectable({
  providedIn: 'root',
})
export class MockAuth {
  private readonly database = inject(MockDatabase);
  private readonly storageKey = 'bolexa.current-user-id.v1';
  private readonly currentUserId = signal(this.loadUserId());

  readonly demoUsers = computed(() =>
    this.database.state().users.filter((user) => user.role !== 'admin'),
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
    if (!this.database.state().users.some((user) => user.id === userId)) {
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

  switchToArea(area: AppArea): string {
    this.switchRole(area);

    return this.defaultRouteForRole(area);
  }

  resetDemoUser(): void {
    this.switchRole('consumer');
  }

  private findCurrentUser(): User {
    const users = this.database.state().users;
    const selectedUser = users.find((user) => user.id === this.currentUserId());

    return selectedUser ?? users.find((user) => user.role === 'consumer') ?? users[0];
  }

  canRestoreAccount(): boolean {
    return this.database.lastSavePersisted() && this.currentUser().id === this.loadUserId();
  }

  private loadUserId(): string {
    try {
      if (typeof localStorage === 'undefined') {
        return 'user-andrea';
      }

      return localStorage.getItem(this.storageKey) ?? 'user-andrea';
    } catch {
      return 'user-andrea';
    }
  }

  private persistUserId(userId: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, userId);
      }
    } catch {
      // Auth is mocked; persistence is not critical for the demo.
    }
  }
}
