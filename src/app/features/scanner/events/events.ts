import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { scannerLabels } from '../../../core/content/scanner-labels';
import { ScannerEventSummary } from '../../../data-access/models';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { normalizeSearch } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { SearchInput } from '../../../shared/ui/search-input/search-input';

import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { AdmissionProgress } from '../admission-progress/admission-progress';
@Component({
  selector: 'app-events',
  imports: [
    EventSummary,
    AdmissionProgress,
    EmptyState,
    ErrorState,
    LoadingState,
    SearchInput,
    RouterLink,
  ],
  templateUrl: './events.html',
  styleUrl: './events.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Events {
  private readonly scannerRepository = inject(ScannerRepository);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = scannerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly events = signal<ScannerEventSummary[]>([]);

  protected readonly query = signal('');
  protected readonly matches = computed(() => {
    const query = normalizeSearch(this.query());
    if (!query) return this.events();
    const terms = query.split(/\s+/);
    return this.events().filter(({ event, venue, organizer }) => {
      const key = normalizeSearch([event.title, venue.name, venue.city, organizer.name].join(' '));
      return terms.every((word) => key.includes(word));
    });
  });

  constructor() {
    effect(() => {
      this.scannerRepository.changes();
      untracked(() => void this.loadEvents(this.loading() || !!this.errorMessage()));
    });
  }

  protected retryLoad(): void {
    void this.loadEvents();
  }

  private async loadEvents(showLoading = true): Promise<void> {
    const requestId = this.pageState.start(showLoading);

    try {
      const events = await this.scannerRepository.listEvents();

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.events.set(
        events.sort(
          (first, second) => Date.parse(first.event.startsAt) - Date.parse(second.event.startsAt),
        ),
      );
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.events.set([]);
        this.pageState.setError(requestId, this.labels.scannerEvents.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId, showLoading);
    }
  }
}
