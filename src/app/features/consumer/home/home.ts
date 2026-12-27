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
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { TicketDate } from '../../../shared/ui/ticket-date';
import { FavoriteButton } from '../../../shared/ui/favorite-button/favorite-button';
import { EventCollections } from './event-collections';
import { featuredEvents } from './collections';
import { DiscoveryTools } from './discovery-tools';
import { Router, RouterLink } from '@angular/router';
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

  protected readonly labels = appLabels.home;
  protected readonly sizes = coverSizes;
  protected readonly catalog = appLabels.eventsList;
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
  protected readonly preview = computed(() => this.results().slice(0, 6));
  protected readonly suggestions = eventSuggestions(this.results, this.query);
  protected selectPoster(index: number, heading: HTMLElement) {
    this.index.set(index);
    heading.focus({ preventScroll: true });
    if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView({ block: 'center' });
  }
  protected move(step: number) {
    const length = this.featured().length;
    this.index.update((i) => (i + step + length) % length);
  }
  private readonly focus = injectFocusAfterRender();
  protected revealCategory(event: FocusEvent) {
    const strip = event.currentTarget as HTMLElement;
    const button = event.target as HTMLElement;
    const bounds = strip.getBoundingClientRect();
    const { left, right } = button.getBoundingClientRect();
    // Allow space for the focus ring without moving the page vertically.
    const start = left - bounds.left - 6;
    const end = right - bounds.right + 6;
    if (start < 0 || end > 0) strip.scrollLeft += start < 0 ? start : end;
  }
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
