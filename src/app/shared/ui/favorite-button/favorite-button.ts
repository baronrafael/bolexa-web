import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { MockAuth } from '../../../core/auth/mock-auth';
@Component({
  selector: 'app-favorite-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorite-button.html',
  styleUrl: './favorite-button.scss',
})
export class FavoriteButton {
  protected readonly favorites = inject(FavoritesRepository);
  protected readonly auth = inject(MockAuth);
  readonly eventId = input.required<string>();
  readonly title = input.required<string>();
  readonly removed = output<void>();
  protected readonly saved = computed(() => this.favorites.ids().has(this.eventId()));
  protected toggle() {
    this.favorites.toggle(this.eventId());
    if (!this.saved()) this.removed.emit();
  }
}
