import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { coverSizes, EventCover } from '../../../shared/ui/event-cover';
import { PrepareEvent } from '../../../core/navigation/prepare-event';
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
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { EventCategory } from '../../../data-access/models';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { EventCard } from '../../../shared/ui/event-card/event-card';

@Component({
  selector: 'app-home',
  imports: [
    EventCover,
    PrepareEvent,
    RecentSearches,
    EmptyState,
    ErrorState,
    EventCard,
    LoadingState,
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
  protected readonly heroSizes = coverSizes.hero;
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
  protected readonly featured = computed(() =>
    featuredEvents(this.events(), this.preferences.interests(), this.preferences.city()),
  );
  protected readonly posters = computed(() =>
    this.featured().map(({ event }) => ({
      id: event.id,
      title: event.title,
      cover: event.coverImageUrl,
      date: formatDateEsVe(event.startsAt, { day: 'numeric', month: 'short' }),
    })),
  );
  protected readonly index = linkedSignal({
    source: () => this.featured()[0]?.event.id,
    computation: () => 0,
  });
  protected readonly current = computed(() => {
    const detail = this.featured()[this.index()] ?? this.featured()[0];
    if (!detail) return null;
    const { event, venue } = detail;
    const type = lowestAvailable(detail.ticketTypes);
    return {
      event,
      venue,
      images: [event.coverImageUrl],
      date: formatDateEsVe(event.startsAt, {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      time: formatDateEsVe(event.startsAt, { hour: 'numeric', minute: '2-digit' }),
      price: type ? formatMoneyEsVe(type.price, type.currency) : null,
    };
  });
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
  protected move(step: number) {
    const length = this.featured().length;
    this.index.update((i) => (i + step + length) % length);
  }
  protected reset() {
    this.city.set('');
    this.selected.set('all');
    this.query.set('');
  }
  protected retryLoad() {
    this.index.set(0);
    this.eventsResource.reload();
  }
}
