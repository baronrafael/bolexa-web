import { injectEventOperations } from '../event-operations';
import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { buildOrganizerReportReadModel } from '../../../data-access/reports/organizer-report-read-model';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { BarChart } from '../../../shared/ui/bar-chart/bar-chart';
import { CsvExport } from '../components/csv-export';

@Component({
  selector: 'app-reports',
  imports: [BarChart, CsvExport, EmptyState, ErrorState, LoadingState],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reports {
  protected readonly data = injectEventOperations('both');

  protected readonly labels = organizerLabels;
  protected readonly revenueBars = computed(() =>
    this.report().revenueByTicketType.map(({ label, displayValue, percentage }) => ({
      label,
      value: displayValue,
      percentage,
    })),
  );
  protected readonly expanded = signal(false);
  protected readonly from = signal('');
  protected readonly until = signal('');
  protected readonly dateRange = computed(() => {
    const date = (value: string) =>
      formatDateEsVe(value + 'T12:00:00-04:00', { dateStyle: 'medium' });
    const from = this.from(),
      until = this.until();
    if (from && until) return from === until ? date(from) : date(from) + ' – ' + date(until);
    return from ? 'Desde ' + date(from) : until ? 'Hasta ' + date(until) : 'Todo el historial';
  });
  protected readonly invalid = computed(() =>
    Boolean(this.from() && this.until() && this.from() > this.until()),
  );
  protected readonly filteredOrders = computed(() => {
    const start = this.from() ? Date.parse(this.from() + 'T00:00:00-04:00') : -Infinity;
    const end = this.until() ? Date.parse(this.until() + 'T00:00:00-04:00') + 86400000 : Infinity;
    return this.data.orders().filter(({ order }) => {
      const date = Date.parse(order.createdAt);
      return date >= start && date < end;
    });
  });
  protected readonly filteredAttendees = computed(() => {
    if (!this.from() && !this.until()) return this.data.attendees();
    const ids = new Set(this.filteredOrders().map((e) => e.order.id));
    return this.data.attendees().filter((e) => ids.has(e.order.id));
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
      ...(this.data.detail()?.ticketTypes ?? []).map((type, index) => {
        const entries = this.filteredAttendees().filter((t) => t.ticketType.id === type.id);
        return [
          this.data.detail()!.event.title,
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
      eventDetail: this.data.detail(),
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
      this.data.eventId();
      this.resetDates();
      this.expanded.set(false);
    });
  }
}
