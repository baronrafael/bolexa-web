import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { coverSizes, EventCover } from '../../../shared/ui/event-cover';
import { PrepareEvent } from '../../../core/navigation/purchase-pages';
import { DiscoveryPreferences } from '../discovery-preferences';
import { RecentSearches } from '../recent-searches';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { injectFocusAfterRender, revealOption } from '../../../shared/ui/focus-after-render';
import { TicketDate } from '../../../shared/ui/ticket-date';
import { FavoriteButton } from '../../../shared/ui/favorite-button/favorite-button';
import { EventCollections } from './event-collections';
import { featuredEvents } from './collections';
import { DiscoveryTools } from './discovery-tools';
import { Router, RouterLink } from '@angular/router';
import { catalogLabels } from '../../../core/content/catalog-labels';
import { appLabels } from '../../../core/content/app-labels';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import {
  lowestAvailable,
  createEventSearch,
  eventSuggestions,
} from '../../../shared/search/event-discovery';
import { formatDateEsVe, formatTicketPrice } from '../../../shared/formatting/formatters';
import { EventCategory } from '../../../data-access/models';
import { EmptyState, ErrorState } from '../../../shared/ui/page-states';
import { EventCard } from '../../../shared/ui/event-card/event-card';

@Component({
  selector: 'app-home',
  imports: [
    TicketDate,
    FavoriteButton,
    EventCover,
    PrepareEvent,
    RecentSearches,
    EmptyState,
    ErrorState,
    EventCard,
    RouterLink,
    DiscoveryTools,
    EventCollections,
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly preferences = inject(DiscoveryPreferences);
  private readonly router = inject(Router);
  protected browse(slug?: string) {
    this.preferences.remember(this.query());
    void this.router.navigate(slug ? ['/events', slug] : ['/events'], {
      queryParams: this.params(),
    });
  }
  protected readonly favorites = inject(FavoritesRepository);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly eventsResource = resource({
    loader: () => this.eventsRepository.listEvents(),
  });

  constructor() {
    // Seed the resource from this browser's catalog. Keep its asynchronous
    // error and retry path if the snapshot cannot be read.
    try {
      this.eventsResource.set(this.eventsRepository.catalogSnapshot());
    } catch {
      // The loader handles unavailable data and exposes the error to the page.
    }
  }

  protected readonly labels = catalogLabels.home;
  protected readonly sizes = coverSizes;
  protected readonly catalog = catalogLabels.eventsList;
  protected readonly categories = appLabels.shared.eventCard.categories;
  protected readonly events = computed(() =>
    this.eventsResource.hasValue() ? this.eventsResource.value() : [],
  );
  protected readonly loading = this.eventsResource.isLoading;
  protected readonly error = this.eventsResource.error;
  protected readonly query = signal('');
  protected readonly city = signal('');
  protected readonly cities = computed(() =>
    [...new Set(this.events().map((d) => d.venue.city))].sort((a, b) => a.localeCompare(b, 'es')),
  );
  protected readonly selected = signal<EventCategory | 'all'>('all');
  protected readonly options = computed(() => [
    ...new Set(this.events().map((d) => d.event.category)),
  ]);
  private readonly featured = computed(() =>
    featuredEvents(this.events(), this.preferences.interests(), this.preferences.city()),
  );
  protected readonly posters = computed(() =>
    this.featured().map(({ event, venue, ticketTypes }) => {
      const type = lowestAvailable(ticketTypes);
      return {
        event,
        venue,
        price: type ? formatTicketPrice(type) : null,
        date: formatDateEsVe(event.startsAt, { day: 'numeric', month: 'short' }),
        time: formatDateEsVe(event.startsAt, { hour: 'numeric', minute: '2-digit' }),
      };
    }),
  );
  protected readonly index = linkedSignal({
    source: () => this.featured()[0]?.event.id,
    computation: () => 0,
  });
  protected readonly current = computed(() => this.posters()[this.index()] ?? this.posters()[0]);
  protected readonly filtering = computed(
    () => !!this.city() || !!this.query().trim() || this.selected() !== 'all',
  );
  protected readonly params = computed(() => ({
    search: this.query().trim() || null,
    city: this.city() || null,
    category: this.selected() === 'all' ? null : this.selected(),
  }));
  private readonly matches = createEventSearch(this.events, this.query);
  protected readonly results = computed(() =>
    this.matches().filter(
      (d) =>
        (this.selected() === 'all' || d.event.category === this.selected()) &&
        (!this.city() || d.venue.city === this.city()),
    ),
  );
  protected readonly preview = computed(() => {
    if (this.filtering()) return this.results();
    const featured = new Set(this.featured().map(({ event }) => event.id));
    return this.results()
      .filter(({ event }) => !featured.has(event.id))
      .slice(0, 6);
  });
  protected readonly suggestions = eventSuggestions(this.results, this.query);
  protected selectPoster(index: number) {
    this.index.set(index);
    this.focus('.spotlight h1');
  }
  protected move(step: number) {
    const length = this.featured().length;
    this.index.update((i) => (i + step + length) % length);
  }
  private readonly focus = injectFocusAfterRender();
  protected readonly revealOption = revealOption;
  protected chooseCategory(value: EventCategory | 'all') {
    this.selected.set(value);
    this.focus('.scrollable [aria-pressed=true]');
  }
  protected reset() {
    this.focus('#home-search');
    this.city.set('');
    this.selected.set('all');
    this.query.set('');
  }
  protected retryLoad() {
    this.index.set(0);
    this.eventsResource.reload();
  }
}
