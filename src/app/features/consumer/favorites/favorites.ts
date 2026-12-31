import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  linkedSignal,
  afterNextRender,
  Injector,
  ElementRef,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PrepareEvent } from '../../../core/navigation/purchase-pages';
import { ChangeNotice } from '../../../shared/ui/change-notice';
import { FavoriteButton } from '../../../shared/ui/favorite-button/favorite-button';
import { eventOffer } from '../../../shared/search/event-discovery';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { Event } from '../../../data-access/models';
@Component({
  selector: 'app-favorites',
  imports: [
    RouterLink,
    PrepareEvent,
    ChangeNotice,
    FavoriteButton,
    EventSummary,
    EmptyState,
    ErrorState,
    LoadingState,
  ],
  styleUrl: './favorites.scss',
  templateUrl: './favorites.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Favorites {
  private readonly events = inject(EventsRepository);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly favorites = inject(FavoritesRepository);
  protected readonly catalog = resource({ loader: () => this.events.listEvents() });
  protected readonly removed = linkedSignal({
    source: this.favorites.ids,
    computation: (): Event | null => null,
  });
  protected readonly rows = computed(() => {
    if (!this.catalog.hasValue()) return [];
    const ids = this.favorites.ids();
    const removedId = this.removed()?.id;
    return this.catalog
      .value()
      .filter(({ event }) => ids.has(event.id) || event.id === removedId)
      .map((detail) => ({
        detail,
        removed: detail.event.id === removedId,
        offer: eventOffer(detail.ticketTypes),
      }));
  });
  protected readonly count = computed(() => this.rows().filter((row) => !row.removed).length);

  protected async remove(event: Event) {
    if (!this.favorites.ids().has(event.id)) return;
    await this.favorites.toggle(event.id);
    this.removed.set(event);
    this.focus('.undo');
  }
  protected async undo() {
    const event = this.removed();
    if (!event) return;
    if (!this.favorites.ids().has(event.id)) await this.favorites.toggle(event.id);
    this.removed.set(null);
    const index = this.rows().findIndex(({ detail }) => detail.event.id === event.id);
    this.focus('app-favorite-button button', index);
  }
  private focus(selector: string, index = 0) {
    afterNextRender(
      () => this.host.nativeElement.querySelectorAll<HTMLElement>(selector)[index]?.focus(),
      { injector: this.injector },
    );
  }
}
