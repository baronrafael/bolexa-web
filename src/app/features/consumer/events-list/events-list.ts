import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { availableQuantity } from '../../../data-access/event-availability';
import { DiscoveryPreferences } from '../discovery-preferences';
import { RecentSearches } from '../recent-searches';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { EventCategory, EventDetail } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { createEventSearch } from '../../../shared/search/event-discovery';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { EventCard } from '../../../shared/ui/event-card/event-card';
import { SearchInput } from '../../../shared/ui/search-input/search-input';

type CategoryFilter = EventCategory | 'all';
type DateFilter = 'all' | 'next_90_days' | 'later';

@Component({
  selector: 'app-events-list',
  imports: [RecentSearches, EmptyState, ErrorState, EventCard, LoadingState, SearchInput],
  templateUrl: './events-list.html',
  styleUrl: './events-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsList {
  protected readonly preferences = inject(DiscoveryPreferences);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly favorites = inject(FavoritesRepository);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly eventsResource = resource({
    loader: () => this.eventsRepository.listEvents(),
  });

  protected readonly labels = appLabels;
  protected readonly events = computed(() =>
    this.eventsResource.hasValue() ? this.eventsResource.value() : [],
  );
  protected readonly loading = this.eventsResource.isLoading;
  protected readonly error = this.eventsResource.error;
  protected readonly query = signal('');
  protected readonly selectedCategory = signal<CategoryFilter>('all');
  protected readonly selectedCity = signal('all');
  protected readonly selectedDate = signal<DateFilter>('all');
  protected readonly availableOnly = signal(false);
  protected readonly sort = signal('date');

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.query.set(params.get('search') ?? '');
      this.selectedCategory.set(this.parseCategory(params.get('category')));
      this.selectedCity.set(params.get('city') || 'all');
      this.selectedDate.set(this.parseDate(params.get('date')));
      this.availableOnly.set(params.get('available') === '1');
      this.sort.set(params.get('sort') === 'name' ? 'name' : 'date');
    });
  }
  private parseDate(value: string | null): DateFilter {
    return value === 'next_90_days' || value === 'later' ? value : 'all';
  }
  private syncUrl() {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        search: this.query() || null,
        category: this.selectedCategory() === 'all' ? null : this.selectedCategory(),
        date: this.selectedDate() === 'all' ? null : this.selectedDate(),
        city: this.selectedCity() === 'all' ? null : this.selectedCity(),
        available: this.availableOnly() ? '1' : null,
        sort: this.sort() === 'name' ? 'name' : null,
      },
    });
  }
  protected toggleAvailability() {
    this.availableOnly.update((v) => !v);
    this.syncUrl();
  }
  protected setSort(value: string) {
    this.sort.set(value);
    this.syncUrl();
  }

  protected readonly categoryOptions = (
    Object.entries(appLabels.shared.eventCard.categories) as Array<[EventCategory, string]>
  ).map(([value, label]) => ({
    label,
    value,
  }));
  protected readonly dateOptions: Array<{ label: string; value: DateFilter }> = [
    { label: appLabels.eventsList.filters.allDates, value: 'all' },
    { label: appLabels.eventsList.filters.next90Days, value: 'next_90_days' },
    { label: appLabels.eventsList.filters.later, value: 'later' },
  ];
  protected readonly cityOptions = computed(() => {
    const cities = new Set(this.events().map((eventDetail) => eventDetail.venue.city));

    return [...cities].sort((first, second) => first.localeCompare(second));
  });
  private readonly matches = createEventSearch(this.events, this.query);
  protected readonly filteredEvents = computed(() => {
    const selectedCategory = this.selectedCategory();
    const selectedCity = this.selectedCity();
    const selectedDate = this.selectedDate();

    const matches = this.matches().filter((eventDetail) => {
      return (
        (!this.availableOnly() ||
          eventDetail.ticketTypes.some((type) => availableQuantity(type) > 0)) &&
        (selectedCategory === 'all' || eventDetail.event.category === selectedCategory) &&
        (selectedCity === 'all' || eventDetail.venue.city === selectedCity) &&
        this.matchesDateFilter(eventDetail, selectedDate)
      );
    });
    return this.sort() === 'name'
      ? matches.sort((a, b) => a.event.title.localeCompare(b.event.title, 'es'))
      : matches;
  });
  protected readonly resultCountLabel = computed(() => {
    const count = this.filteredEvents().length;
    const suffix =
      count === 1 ? this.labels.eventsList.results.singular : this.labels.eventsList.results.plural;

    return `${count} ${suffix}`;
  });

  protected readonly filtersOpen = signal(false);
  protected readonly filterCount = computed(
    () =>
      [this.selectedCategory(), this.selectedCity(), this.selectedDate()].filter((v) => v !== 'all')
        .length + Number(this.availableOnly()),
  );
  protected toggleFilters() {
    this.filtersOpen.update((open) => !open);
  }
  protected readonly hasFilters = computed(() =>
    Boolean(
      this.query() ||
      this.availableOnly() ||
      this.sort() !== 'date' ||
      this.selectedCategory() !== 'all' ||
      this.selectedCity() !== 'all' ||
      this.selectedDate() !== 'all',
    ),
  );
  protected resetFilters() {
    this.query.set('');
    this.selectedCategory.set('all');
    this.selectedCity.set('all');
    this.selectedDate.set('all');
    this.availableOnly.set(false);
    this.sort.set('date');
    this.syncUrl();
  }
  protected setQuery(query: string): void {
    this.query.set(query);
    this.syncUrl();
  }

  protected setCategory(event: Event): void {
    this.selectedCategory.set((event.target as HTMLSelectElement).value as CategoryFilter);
    this.syncUrl();
  }

  protected setCity(event: Event): void {
    this.selectedCity.set((event.target as HTMLSelectElement).value);
    this.syncUrl();
  }

  protected setDate(event: Event): void {
    this.selectedDate.set((event.target as HTMLSelectElement).value as DateFilter);
    this.syncUrl();
  }

  protected retryLoad(): void {
    this.eventsResource.reload();
  }

  private matchesDateFilter(eventDetail: EventDetail, filter: DateFilter): boolean {
    if (filter === 'all') {
      return true;
    }

    const eventDate = new Date(eventDetail.event.startsAt).getTime();
    const now = Date.now();
    const next90Days = now + 90 * 24 * 60 * 60 * 1000;

    return filter === 'next_90_days'
      ? eventDate >= now && eventDate <= next90Days
      : eventDate > next90Days;
  }

  private parseCategory(value: string | null): CategoryFilter {
    const categories = Object.keys(appLabels.shared.eventCard.categories);

    return value && categories.includes(value) ? (value as EventCategory) : 'all';
  }
}
