import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { Attendee, EventDetail } from '../../../data-access/models';
import { buildOrganizerReportReadModel } from '../../../data-access/reports/organizer-report-read-model';
import {
  OrganizerOrder,
  OrganizerRepository,
} from '../../../data-access/repositories/organizer-repository';
import { formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState } from '../../../shared/ui/page-states';
import { MetricCard } from '../../../shared/ui/metric-card/metric-card';
import { BarChart } from '../../../shared/ui/bar-chart/bar-chart';
import { CsvExport } from '../components/csv-export';
import { OrganizerEventSubnav } from '../components/organizer-event-subnav/organizer-event-subnav';

@Component({
  selector: 'app-reports',
  imports: [BarChart, CsvExport, EmptyState, LoadingState, MetricCard, OrganizerEventSubnav],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reports {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = organizerLabels;
  protected readonly revenueBars = computed(() =>
    this.report().revenueByTicketType.map(({ label, displayValue, percentage }) => ({
      label,
      value: displayValue,
      percentage,
    })),
  );
  protected readonly loading = this.pageState.loading;
  protected readonly notFound = this.pageState.notFound;
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly orders = signal<OrganizerOrder[]>([]);
  protected readonly attendees = signal<Attendee[]>([]);
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly from = signal('');
  protected readonly until = signal('');
  protected readonly invalid = computed(() =>
    Boolean(this.from() && this.until() && this.from() > this.until()),
  );
  protected readonly filteredOrders = computed(() => {
    const start = this.from() ? Date.parse(this.from() + 'T00:00:00-04:00') : -Infinity;
    const end = this.until() ? Date.parse(this.until() + 'T00:00:00-04:00') + 86400000 : Infinity;
    return this.orders().filter(({ order }) => {
      const date = Date.parse(order.createdAt);
      return date >= start && date < end;
    });
  });
  protected readonly filteredAttendees = computed(() => {
    if (!this.from() && !this.until()) return this.attendees();
    const ids = new Set(this.filteredOrders().map((e) => e.order.id));
    return this.attendees().filter((e) => ids.has(e.order.id));
  });
  protected resetDates(): void {
    this.from.set('');
    this.until.set('');
  }
  protected readonly csvRows = computed(() => {
    const report = this.report();
    return [
      [
        'Evento',
        'Desde',
        'Hasta',
        'Tipo de entrada',
        'Moneda',
        'Entradas vendidas',
        'Ingresos sin comisiones',
        'Ingresaron',
        'Sin ingresar',
      ],
      ...(this.eventDetail()?.ticketTypes ?? []).map((type, index) => {
        const entries = this.filteredAttendees().filter((t) => t.ticketType.id === type.id);
        return [
          this.eventDetail()!.event.title,
          this.from(),
          this.until(),
          type.name,
          type.currency,
          report.ticketsByType[index].value,
          report.revenueByTicketType[index].value.toFixed(2),
          entries.filter((t) => t.ticket.status === 'used').length,
          entries.filter((t) => t.ticket.status === 'valid').length,
        ];
      }),
    ];
  });
  protected readonly report = computed(() =>
    buildOrganizerReportReadModel({
      eventDetail: this.eventDetail(),
      orders: this.filteredOrders(),
      attendees: this.filteredAttendees(),
      labels: {
        metrics: this.labels.organizerReports.metrics,
        labels: this.labels.organizerReports.labels,
        paymentMethods: this.labels.checkout.paymentMethods,
      },
      formatMoney: formatMoneyEsVe,
    }),
  );

  constructor() {
    effect(() => {
      const organizerId = this.organizerId();
      const eventId = this.eventId();

      if (organizerId && eventId) {
        void this.loadReports(organizerId, eventId);
      }
    });
  }

  private async loadReports(organizerId: string, eventId: string): Promise<void> {
    this.resetDates();
    const requestId = this.pageState.start();

    try {
      const [eventDetail, orders, attendees] = await Promise.all([
        this.organizerRepository.getEvent(organizerId, eventId),
        this.organizerRepository.listEventOrders(organizerId, eventId),
        this.organizerRepository.listEventAttendees(organizerId, eventId),
      ]);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.pageState.setNotFound(requestId, !eventDetail);
      this.eventDetail.set(eventDetail);
      this.orders.set(orders);
      this.attendees.set(attendees);
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
