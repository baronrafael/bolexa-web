import { watchScanEvent } from '../watch-scan-event';
import { ScanEventHeading } from '../scan-event-heading';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { scannerLabels } from '../../../core/content/scanner-labels';
import { ScannerEventSummary } from '../../../data-access/models';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { AdmissionProgress } from '../admission-progress/admission-progress';

@Component({
  selector: 'app-event-summary',
  imports: [ScanEventHeading, EmptyState, ErrorState, LoadingState, AdmissionProgress, RouterLink],
  templateUrl: './event-summary.html',
  styleUrl: './event-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventSummary {
  private readonly route = inject(ActivatedRoute);
  private readonly scannerRepository = inject(ScannerRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = scannerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = this.pageState.notFound;
  protected readonly summary = signal<ScannerEventSummary | null>(null);
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  constructor() {
    watchScanEvent(this.eventId, (id) => void this.loadSummary(id));
  }

  protected formatDate(value: string): string {
    return formatDateEsVe(value, {
      dateStyle: 'full',
      timeStyle: 'short',
    });
  }

  protected retryLoad(): void {
    const eventId = this.eventId();

    if (eventId) {
      void this.loadSummary(eventId);
    }
  }

  private async loadSummary(eventId: string): Promise<void> {
    const loading = this.summary()?.event.id !== eventId || this.loading();
    const requestId = this.pageState.start(loading);

    try {
      const summary = await this.scannerRepository.getEventSummary(eventId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.pageState.setNotFound(requestId, !summary);
      this.summary.set(summary);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.summary.set(null);
        this.pageState.setError(requestId, this.labels.scannerEventSummary.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId, loading);
    }
  }
}
