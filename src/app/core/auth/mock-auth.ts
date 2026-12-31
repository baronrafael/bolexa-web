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

  saveBuyerProfile(
    contact: Pick<User, 'name' | 'email' | 'phone'>,
    preferences: NonNullable<User['purchasePreferences']>,
  ): Promise<boolean> {
    const current = this.currentUser();
    if (current.role !== 'consumer') throw new Error('Solo el comprador puede editar este perfil.');
    this.database.update((state) => {
      const buyer = state.users.find((u) => u.id === current.id && u.role === 'consumer');
      if (!buyer) throw new Error('No encontramos la cuenta del comprador.');
      buyer.name = contact.name.trim();
      buyer.email = contact.email.trim();
      buyer.phone = contact.phone?.trim() || undefined;
      buyer.purchasePreferences = { ...preferences };
      buyer.updatedAt = new Date().toISOString();
    });
    return this.database.whenSaved();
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
