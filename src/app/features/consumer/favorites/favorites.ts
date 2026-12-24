import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
  afterNextRender,
  Injector,
  ElementRef,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { EventCard } from '../../../shared/ui/event-card/event-card';
import { ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { Event } from '../../../data-access/models';
@Component({
  selector: 'app-favorites',
  imports: [RouterLink, EventCard, ErrorState, LoadingState],
  templateUrl: './favorites.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Favorites {
  private readonly events = inject(EventsRepository);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly favorites = inject(FavoritesRepository);
  protected readonly catalog = resource({ loader: () => this.events.listEvents() });
  protected readonly saved = computed(() =>
    this.catalog.hasValue()
      ? this.catalog.value().filter((d) => this.favorites.ids().has(d.event.id))
      : [],
  );
  protected readonly removed = signal<Event | null>(null);
  protected remove(event: Event) {
    if (!this.favorites.ids().has(event.id)) return;
    this.favorites.toggle(event.id);
    this.removed.set(event);
    this.focus('.undo');
  }
  protected undo(event: Event) {
    if (!this.favorites.ids().has(event.id)) this.favorites.toggle(event.id);
    this.removed.set(null);
    const index = this.saved().findIndex((d) => d.event.id === event.id);
    this.focus('app-event-card app-favorite-button button', index);
  }
  private focus(selector: string, index = 0) {
    afterNextRender(
      () => this.host.nativeElement.querySelectorAll<HTMLElement>(selector)[index]?.focus(),
      { injector: this.injector },
    );
  }
}
