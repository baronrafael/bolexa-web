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
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { Attendee, Currency, EventDetail } from '../../../data-access/models';
import { OrganizerRepository } from '../../../data-access/repositories/organizer-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState, MetricCard, StatusBadge } from '../../../shared/ui';

@Component({
  selector: 'app-organizer-event-detail',
  imports: [EmptyState, LoadingState, MetricCard, RouterLink, StatusBadge],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerEventDetail {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = this.pageState.notFound;
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly attendees = signal<Attendee[]>([]);
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly ticketsSold = computed(
    () =>
      this.eventDetail()?.ticketTypes.reduce(
        (total, ticketType) => total + ticketType.quantitySold,
        0,
      ) ?? 0,
  );
  protected readonly totalCapacity = computed(
    () =>
      this.eventDetail()?.ticketTypes.reduce(
        (total, ticketType) => total + ticketType.quantityTotal,
        0,
      ) ?? 0,
  );
  protected readonly revenue = computed(() => {
    const detail = this.eventDetail();
    const total =
      detail?.ticketTypes.reduce(
        (sum, ticketType) => sum + ticketType.quantitySold * ticketType.price,
        0,
      ) ?? 0;
    const currency = detail?.ticketTypes[0]?.currency ?? 'USD';

    return this.formatMoney(total, currency);
  });
  protected readonly checkedInTickets = computed(
    () => this.attendees().filter((attendee) => attendee.ticket.status === 'used').length,
  );
  protected readonly checkInProgress = computed(() => {
    const sold = this.ticketsSold();

    if (sold === 0) {
      return 0;
    }

    return Math.round((this.checkedInTickets() / sold) * 100);
  });
  protected readonly metricCards = computed(() => {
    const labels = this.labels.organizerEventDetail.metrics;

    return [
      {
        description: labels.ticketsSoldDescription,
        title: labels.ticketsSold,
        tone: 'success' as const,
        value: this.ticketsSold(),
      },
      {
        description: labels.revenueDescription,
        title: labels.revenue,
        tone: 'primary' as const,
        value: this.revenue(),
      },
      {
        description: labels.checkInsDescription,
        title: labels.checkIns,
        tone: 'warning' as const,
        value: `${this.checkedInTickets()} / ${this.ticketsSold()}`,
      },
      {
        description: labels.capacityDescription,
        title: labels.capacity,
        tone: 'neutral' as const,
        value: this.totalCapacity(),
      },
    ];
  });

  constructor() {
    effect(() => {
      const organizerId = this.organizerId();
      const eventId = this.eventId();

      if (organizerId && eventId) {
        void this.loadEvent(organizerId, eventId);
      }
    });
  }

  protected formatDate(value: string): string {
    return formatDateEsVe(value, {
      dateStyle: 'full',
      timeStyle: 'short',
    });
  }

  protected formatMoney(value: number, currency: Currency): string {
    return formatMoneyEsVe(value, currency);
  }

  protected retry(): void {
    const organizerId = this.organizerId();
    const eventId = this.eventId();

    if (organizerId && eventId) {
      void this.loadEvent(organizerId, eventId);
    }
  }

  private async loadEvent(organizerId: string, eventId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const [eventDetail, attendees] = await Promise.all([
        this.organizerRepository.getEvent(organizerId, eventId),
        this.organizerRepository.listEventAttendees(organizerId, eventId),
      ]);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.pageState.setNotFound(requestId, !eventDetail);
      this.eventDetail.set(eventDetail);
      this.attendees.set(attendees);
    } catch {
      this.pageState.setError(requestId, this.labels.organizerEventDetail.errorDescription);
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
