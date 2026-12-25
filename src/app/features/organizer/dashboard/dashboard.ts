import { TicketDate } from '../../../shared/ui/ticket-date';
import { periods, parsePeriod, Period, salesBreakdown } from '../sales-window';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { eventSales } from '../event-sales';
import { OrganizerDashboardSummary } from '../../../data-access/models';
import { OrganizerRepository } from '../../../data-access/repositories/organizer-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

@Component({
  selector: 'app-dashboard',
  imports: [TicketDate, EmptyState, ErrorState, LoadingState, RouterLink, StatusBadge],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly pageState = createAsyncPageState();

  protected readonly periods = periods;
  protected readonly period = signal<Period>('all');
  protected readonly parsePeriod = parsePeriod;
  protected readonly breakdown = computed(() =>
    salesBreakdown(this.summary()?.sales ?? [], this.period()),
  );
  protected readonly labels = organizerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly summary = signal<OrganizerDashboardSummary | null>(null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly sales = eventSales;
  protected readonly revenue = computed(() =>
    Object.entries(this.summary()?.revenueByCurrency ?? {}).map(([currency, amount]) =>
      formatMoneyEsVe(amount, currency),
    ),
  );
  protected readonly pending = computed(
    () => this.summary()?.reviewQueue.reduce((sum, item) => sum + item.count, 0) ?? 0,
  );
  protected readonly expanded = signal(false);
  protected readonly upcoming = computed(() => {
    const events = this.summary()?.upcomingEvents ?? [];
    return this.expanded() ? events : events.slice(0, 4);
  });
  constructor() {
    effect(() => {
      const organizerId = this.organizerId();

      if (organizerId) {
        void this.loadDashboard(organizerId);
      }
    });
  }

  protected eventTime(value: string) {
    return formatDateEsVe(value, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  }
  protected formatDate(value: string): string {
    return formatDateEsVe(value, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  protected readonly formatMoney = formatMoneyEsVe;

  protected retryLoad(): void {
    const organizerId = this.organizerId();

    if (organizerId) {
      void this.loadDashboard(organizerId);
    }
  }

  private async loadDashboard(organizerId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const summary = await this.organizerRepository.getDashboard(organizerId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.summary.set(summary);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.summary.set(null);
        this.pageState.setError(requestId, this.labels.organizerDashboard.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
