import { injectEventOperations } from '../event-operations';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { formatDateEsVe, normalizeSearch } from '../../../shared/formatting/formatters';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { Attendee } from '../../../data-access/models';
import { OrganizerAttendeeListItem } from '../components/organizer-attendee-list-item/organizer-attendee-list-item';
import { OrganizerListTools } from '../components/organizer-list-tools/organizer-list-tools';
import { CsvExport } from '../components/csv-export';

@Component({
  selector: 'app-attendees',
  imports: [
    CsvExport,
    EmptyState,
    ErrorState,
    LoadingState,
    OrganizerAttendeeListItem,
    OrganizerListTools,
  ],
  templateUrl: './attendees.html',
  styleUrl: './attendees.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Attendees {
  protected readonly data = injectEventOperations('attendees');

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParamMap);

  protected readonly labels = organizerLabels;
  protected readonly searchQuery = signal('');
  protected readonly status = signal('');
  protected readonly typeId = signal('');
  protected readonly types = computed(() =>
    Array.from(new Map(this.attendees().map((t) => [t.ticketType.id, t.ticketType.name]))),
  );
  protected readonly states = [
    { value: '', label: 'Todos los estados' },
    { value: 'valid', label: 'Sin ingresar' },
    { value: 'listed', label: 'En reventa' },
    { value: 'used', label: 'Ingresaron' },
    { value: 'cancelled', label: 'Canceladas' },
    { value: 'refunded', label: 'Reembolsadas' },
  ];
  protected readonly activeFilters = computed(() =>
    [
      this.status() ? (this.states.find((item) => item.value === this.status())?.label ?? '') : '',
      this.types().find((type) => type[0] === this.typeId())?.[1] ?? '',
    ].filter(Boolean),
  );
  protected clearFilters(): void {
    this.status.set('');
    this.typeId.set('');
    this.searchQuery.set('');
    if (this.params()?.has('order'))
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { order: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
  }
  protected readonly csvRows = computed(() => [
    [
      'holder_name',
      'holder_email',
      'ticket_type',
      'ticket_status',
      'checked_in_at',
      'order_id',
      'ticket_id',
    ],
    ...this.filteredAttendees().map(({ ticket, ticketType, order }) => [
      ticket.holderName,
      ticket.holderEmail,
      ticketType.name,
      ticket.status,
      ticket.checkedInAt ?? '',
      order.id,
      ticket.id,
    ]),
  ]);
  protected readonly filteredAttendees = computed(() => {
    const query = normalizeSearch(this.searchQuery());
    const linkedOrder =
      this.params()?.get('order') === this.searchQuery() ? this.searchQuery() : null;

    const status = this.status();
    const type = this.typeId();
    return this.attendees().filter((attendee) => {
      if (
        (status && attendee.ticket.status !== status) ||
        (type && attendee.ticketType.id !== type)
      )
        return false;
      if (!query) return true;
      if (linkedOrder) return attendee.order.id === linkedOrder;
      const searchable = normalizeSearch(
        `${attendee.ticket.seat ?? ''} ${attendee.ticket.holderName} ${attendee.ticket.holderEmail} ${attendee.ticket.id} ${attendee.ticket.qrCode} ${attendee.order.id} ${attendee.ticketType.name}`,
      );

      return searchable.includes(query);
    });
  });
  protected readonly checkedInCount = computed(
    () => this.attendees().filter((attendee) => attendee.ticket.status === 'used').length,
  );
  protected readonly pendingCount = computed(
    () => this.attendees().filter((attendee) => attendee.ticket.status === 'valid').length,
  );
  protected readonly metrics = computed(() => [
    {
      title: this.labels.organizerAttendees.metrics.total,
      value: this.attendees().length,
      tone: 'primary' as const,
    },
    {
      title: this.labels.organizerAttendees.metrics.checkedIn,
      value: this.checkedInCount(),
      tone: 'success' as const,
    },
    {
      title: this.labels.organizerAttendees.metrics.pending,
      value: this.pendingCount(),
      tone: 'warning' as const,
    },
  ]);

  protected readonly attendees = computed(() =>
    [...this.data.attendees()].sort((a, b) =>
      a.ticket.holderName.localeCompare(b.ticket.holderName, 'es'),
    ),
  );
  constructor() {
    effect(() => {
      this.data.eventId();
      this.status.set('');
      this.typeId.set('');
      this.searchQuery.set(this.params()?.get('order') ?? '');
    });
  }

  protected checkInLabel(attendee: Attendee): string {
    return attendee.ticket.checkedInAt
      ? this.formatDate(attendee.ticket.checkedInAt)
      : this.labels.organizerAttendees.notCheckedIn;
  }

  protected formatDate(value: string): string {
    return formatDateEsVe(value, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
}
