import { ScanEventHeading } from '../scan-event-heading';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { scannerLabels } from '../../../core/content/scanner-labels';
import { ScannerEventSummary } from '../../../data-access/models';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState } from '../../../shared/ui/page-states';
import { MetricCard } from '../../../shared/ui/metric-card/metric-card';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

@Component({
  selector: 'app-event-summary',
  imports: [ScanEventHeading, EmptyState, LoadingState, MetricCard, RouterLink, StatusBadge],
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
  protected readonly pendingTickets = computed(() => {
    const summary = this.summary();

    return summary ? Math.max(summary.totalTickets - summary.checkedInTickets, 0) : 0;
  });
  protected readonly checkedInPercentage = computed(() => {
    const summary = this.summary();

    if (!summary || summary.totalTickets === 0) {
      return 0;
    }

    return Math.round((summary.checkedInTickets / summary.totalTickets) * 100);
  });
  protected readonly metricCards = computed(() => {
    const summary = this.summary();
    const labels = this.labels.scannerEventSummary.metrics;

    return [
      {
        title: labels.totalTickets,
        tone: 'primary' as const,
        value: summary?.totalTickets ?? 0,
      },
      {
        title: labels.checkedIn,
        tone: 'success' as const,
        value: summary?.checkedInTickets ?? 0,
      },
      {
        title: labels.pending,
        tone: 'warning' as const,
        value: this.pendingTickets(),
      },
      {
        title: labels.progress,
        tone: 'neutral' as const,
        value: `${this.checkedInPercentage()}%`,
      },
    ];
  });

  constructor() {
    effect(() => {
      const eventId = this.eventId();

      if (eventId) {
        void this.loadSummary(eventId);
      }
    });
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
    const requestId = this.pageState.start();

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
      this.pageState.finish(requestId);
    }
  }
}
