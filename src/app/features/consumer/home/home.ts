import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { normalizeSearch } from '../../../shared/search/normalize-search';
import { EmptyState, EventCard, LoadingState, MetricCard, SearchInput } from '../../../shared/ui';

@Component({
  selector: 'app-home',
  imports: [EmptyState, EventCard, LoadingState, MetricCard, RouterLink, SearchInput],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly eventsRepository = inject(EventsRepository);
  private readonly eventsResource = resource({
    loader: () => this.eventsRepository.listEvents(),
  });

  protected readonly labels = appLabels;
  protected readonly events = computed(() => this.eventsResource.value() ?? []);
  protected readonly loading = this.eventsResource.isLoading;
  protected readonly query = signal('');
  protected readonly featuredEvent = computed(() => this.filteredEvents()[0] ?? this.events()[0]);
  protected readonly previewEvents = computed(() => this.filteredEvents().slice(0, 3));
  protected readonly hasSearchQuery = computed(() => normalizeSearch(this.query()).length > 0);
  protected readonly searchHasNoResults = computed(
    () => this.hasSearchQuery() && this.filteredEvents().length === 0,
  );
  protected readonly searchQueryParams = computed(() => {
    const query = this.query().trim();

    return query ? { search: query } : undefined;
  });

  protected setQuery(query: string): void {
    this.query.set(query);
  }

  private readonly filteredEvents = computed(() => {
    const query = normalizeSearch(this.query());

    if (!query) {
      return this.events();
    }

    return this.events().filter((eventDetail) => {
      const searchableText = normalizeSearch(
        `${eventDetail.event.title} ${eventDetail.event.description} ${eventDetail.venue.name} ${eventDetail.venue.city}`,
      );

      return searchableText.includes(query);
    });
  });
}
