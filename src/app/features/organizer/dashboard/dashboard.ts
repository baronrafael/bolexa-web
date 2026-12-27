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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { EventCover } from '../../../shared/ui/event-cover';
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
  imports: [EventCover, TicketDate, EmptyState, ErrorState, LoadingState, RouterLink, StatusBadge],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly pageState = createAsyncPageState();

  protected readonly periods = periods;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly period = computed(() => parsePeriod(this.params().get('period')));
  protected setPeriod(value: Period) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { period: value === 'all' ? null : value },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  protected readonly breakdown = computed(() =>
    salesBreakdown(this.summary()?.sales ?? [], this.period()),
  );
  protected readonly labels = organizerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly summary = signal<OrganizerDashboardSummary | null>(null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly totals = computed(() => {
    const rows = this.breakdown().flatMap((group) => group.rows);
    return {
      tickets: rows.reduce((sum, row) => sum + row.quantity, 0),
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
    };
  });
  protected readonly covers = computed(
    () =>
      new Map(this.summary()?.upcomingEvents.map(({ event }) => [event.id, event.coverImageUrl])),
  );
  protected readonly pending = computed(
    () => this.summary()?.reviewQueue.reduce((sum, item) => sum + item.count, 0) ?? 0,
  );
  protected readonly expanded = signal(false);
  protected readonly upcoming = computed(() => {
    const events = this.summary()?.upcomingEvents ?? [];
    return (this.expanded() ? events : events.slice(0, 4)).map((detail) => ({
      ...detail,
      sales: eventSales(detail),
      time: this.eventTime(detail.event.startsAt),
    }));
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
