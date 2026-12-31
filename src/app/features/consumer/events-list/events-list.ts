import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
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
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { fromEvent, map } from 'rxjs';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catalogLabels } from '../../../core/content/catalog-labels';
import { appLabels } from '../../../core/content/app-labels';
import { EventCategory, EventDetail } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import {
  createEventSearch,
  eventSuggestions,
  filterTicketTypes,
} from '../../../shared/search/event-discovery';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { EventCard } from '../../../shared/ui/event-card/event-card';
import { SearchInput } from '../../../shared/ui/search-input/search-input';

type CategoryFilter = EventCategory | 'all';
type DateFilter = 'all' | 'next_30_days' | 'next_90_days' | 'later';

@Component({
  selector: 'app-events-list',
  imports: [
    RecentSearches,
    EmptyState,
    ErrorState,
    EventCard,
    LoadingState,
    SearchInput,
    RouterLink,
  ],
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

  protected readonly labels = catalogLabels;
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
  protected readonly limits = [20, 40, 80];
  protected readonly budget = signal(0);
  protected readonly seated = signal(false);
  protected readonly sort = signal('date');
  private readonly focus = injectFocusAfterRender();
  private readonly small =
    typeof matchMedia === 'function' ? matchMedia('(max-width:639px)') : null;
  private readonly mobile = this.small
    ? toSignal(fromEvent(this.small, 'change').pipe(map(() => this.small!.matches)), {
        initialValue: this.small.matches,
      })
    : () => false;
  private readonly view = signal<'list' | 'grid' | null>(null);
  protected readonly compact = computed(() =>
    this.view() ? this.view() === 'list' : this.mobile(),
  );

  protected setView(view: 'list' | 'grid') {
    this.view.set(view);
    this.syncUrl();
  }
  protected showResults() {
    this.filtersOpen.set(false);
    this.focus('#results');
  }
  protected submit() {
    this.preferences.remember(this.query());
    this.showResults();
  }

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.query.set(params.get('search') ?? '');
      this.selectedCategory.set(this.parseCategory(params.get('category')));
      this.selectedCity.set(params.get('city') || 'all');
      this.selectedDate.set(this.parseDate(params.get('date')));
      this.availableOnly.set(params.get('available') === '1');
      const limit = Number(params.get('budget'));
      this.budget.set(this.limits.includes(limit) ? limit : 0);
      this.seated.set(params.get('seated') === '1');
      this.sort.set(params.get('sort') === 'name' ? 'name' : 'date');
      const view = params.get('view');
      this.view.set(view === 'list' || view === 'grid' ? view : null);
    });
  }
  private parseDate(value: string | null): DateFilter {
    return value === 'next_30_days' || value === 'next_90_days' || value === 'later'
      ? value
      : 'all';
  }
  protected readonly params = computed(() => ({
    search: this.query() || null,
    category: this.selectedCategory() === 'all' ? null : this.selectedCategory(),
    date: this.selectedDate() === 'all' ? null : this.selectedDate(),
    city: this.selectedCity() === 'all' ? null : this.selectedCity(),
    available: this.availableOnly() ? '1' : null,
    budget: this.budget() || null,
    seated: this.seated() ? '1' : null,
    sort: this.sort() === 'name' ? 'name' : null,
    view: this.view(),
  }));
  private syncUrl() {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: this.params(),
    });
  }
  protected pick(slug: string) {
    this.preferences.remember(this.query());
    void this.router.navigate(['/events', slug], { queryParams: this.params() });
  }
  protected setBudget(value: string) {
    this.budget.set(Number(value));
    this.syncUrl();
  }
  protected toggleSeats() {
    this.seated.update((v) => !v);
    this.syncUrl();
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
    { label: catalogLabels.eventsList.filters.allDates, value: 'all' },
    { label: catalogLabels.eventsList.filters.next30Days, value: 'next_30_days' },
    { label: catalogLabels.eventsList.filters.next90Days, value: 'next_90_days' },
    { label: catalogLabels.eventsList.filters.later, value: 'later' },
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

    const matches = this.matches().flatMap((detail) => {
      if (
        (selectedCategory !== 'all' && detail.event.category !== selectedCategory) ||
        (selectedCity !== 'all' && detail.venue.city !== selectedCity) ||
        !this.matchesDateFilter(detail, selectedDate)
      )
        return [];
      if (!this.availableOnly() && !this.budget() && !this.seated()) return [detail];
      const ticketTypes = filterTicketTypes(detail.ticketTypes, this.budget(), this.seated());
      return ticketTypes.length ? [{ ...detail, ticketTypes }] : [];
    });
    return this.sort() === 'name'
      ? matches.sort((a, b) => a.event.title.localeCompare(b.event.title, 'es'))
      : matches;
  });
  protected readonly suggestions = eventSuggestions(this.filteredEvents, this.query);
  protected readonly resultCountLabel = computed(() => {
    const count = this.filteredEvents().length;
    if (this.compact()) return count + (count === 1 ? ' evento' : ' eventos');
    const suffix =
      count === 1 ? this.labels.eventsList.results.singular : this.labels.eventsList.results.plural;

    return `${count} ${suffix}`;
  });

  protected readonly filtersOpen = signal(false);
  protected readonly activeFilters = computed(() => {
    const filters = [];
    const category = this.categoryOptions.find((c) => c.value === this.selectedCategory());
    const date = this.dateOptions.find((d) => d.value === this.selectedDate());
    if (category)
      filters.push({ label: category.label, clear: () => this.selectedCategory.set('all') });
    if (this.selectedCity() !== 'all')
      filters.push({ label: this.selectedCity(), clear: () => this.selectedCity.set('all') });
    if (date && date.value !== 'all')
      filters.push({ label: date.label, clear: () => this.selectedDate.set('all') });
    if (this.budget())
      filters.push({ label: 'Hasta US$' + this.budget(), clear: () => this.budget.set(0) });
    if (this.seated())
      filters.push({ label: 'Butacas numeradas', clear: () => this.seated.set(false) });
    if (this.availableOnly())
      filters.push({ label: 'Disponibles', clear: () => this.availableOnly.set(false) });
    return filters;
  });
  protected readonly filterCount = computed(() => this.activeFilters().length);
  protected removeFilter(clear: () => void, index: number) {
    clear();
    this.syncUrl();
    const count = this.filterCount();
    this.focus(count ? `.tags button:nth-child(${Math.min(index + 1, count)})` : '.filters-toggle');
  }
  protected toggleFilters() {
    this.filtersOpen.update((open) => !open);
  }
  protected readonly hasFilters = computed(() =>
    Boolean(this.query() || this.filterCount() || this.sort() !== 'date'),
  );
  protected readonly canBroaden = computed(
    () => !!this.query().trim() && this.filterCount() > 0 && this.matches().length > 0,
  );
  protected editSearch() {
    this.focus('#events-search');
  }
  protected resetFilters(keepSearch = false) {
    if (!keepSearch) {
      this.query.set('');
      this.sort.set('date');
    }
    this.selectedCategory.set('all');
    this.selectedCity.set('all');
    this.selectedDate.set('all');
    this.availableOnly.set(false);
    this.budget.set(0);
    this.seated.set(false);
    this.filtersOpen.set(false);
    this.syncUrl();
    this.focus(keepSearch ? '#results' : '#events-search');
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
    const until = now + (filter === 'next_30_days' ? 30 : 90) * 86400000;
    return filter === 'later' ? eventDate > until : eventDate >= now && eventDate <= until;
  }

  private parseCategory(value: string | null): CategoryFilter {
    const categories = Object.keys(appLabels.shared.eventCard.categories);

    return value && categories.includes(value) ? (value as EventCategory) : 'all';
  }
}
