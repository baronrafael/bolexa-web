import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { createEventSearch } from '../../../shared/search/event-discovery';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { EventDetail } from '../../../data-access/models';
import { OrganizerRepository } from '../../../data-access/repositories/organizer-repository';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { SearchInput } from '../../../shared/ui/search-input/search-input';
import { OrganizerEventListItem } from '../components/organizer-event-list-item/organizer-event-list-item';

@Component({
  selector: 'app-events',
  imports: [EmptyState, LoadingState, OrganizerEventListItem, RouterLink, ErrorState, SearchInput],
  templateUrl: './events.html',
  styleUrl: './events.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Events {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = organizerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly events = signal<EventDetail[]>([]);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParamMap);
  protected readonly error = this.pageState.errorMessage;
  protected readonly search = computed(() => this.params()?.get('q') ?? '');
  protected readonly statuses = ['published', 'draft', 'completed', 'cancelled'] as const;
  protected readonly status = computed(
    () => this.statuses.find((status) => status === this.params()?.get('estado')) ?? '',
  );
  private readonly matches = createEventSearch(this.events, this.search);
  protected readonly filtered = computed(() =>
    this.matches().filter((detail) => !this.status() || detail.event.status === this.status()),
  );
  protected filter(q: string, estado: string) {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: { q: q || null, estado: estado || null },
    });
  }
  constructor() {
    effect(() => {
      const organizerId = this.organizerId();

      if (organizerId) {
        void this.loadEvents(organizerId);
      }
    });
  }

  protected retry() {
    const id = this.organizerId();
    if (id) void this.loadEvents(id);
  }
  private async loadEvents(organizerId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const events = await this.organizerRepository.listEvents(organizerId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.events.set(
        events.sort(
          (first, second) => Date.parse(first.event.startsAt) - Date.parse(second.event.startsAt),
        ),
      );
    } catch {
      if (this.pageState.isCurrent(requestId))
        this.pageState.setError(requestId, 'Vuelve a intentarlo para consultar tu cartelera.');
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
