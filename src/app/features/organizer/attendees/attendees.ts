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
import { organizerLabels } from '../../../core/content/organizer-labels';
import { Attendee } from '../../../data-access/models';
import { OrganizerRepository } from '../../../data-access/repositories/organizer-repository';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { normalizeSearch } from '../../../shared/search/normalize-search';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState } from '../../../shared/ui/page-states';
import { MetricCard } from '../../../shared/ui/metric-card/metric-card';
import { SearchInput } from '../../../shared/ui/search-input/search-input';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { OrganizerAttendeeListItem } from '../components/organizer-attendee-list-item/organizer-attendee-list-item';
import { CsvExport } from '../components/csv-export';
import { OrganizerEventSubnav } from '../components/organizer-event-subnav/organizer-event-subnav';

@Component({
  selector: 'app-attendees',
  imports: [
    CsvExport,
    EmptyState,

    LoadingState,
    MetricCard,
    OrganizerAttendeeListItem,
    OrganizerEventSubnav,
    RouterLink,
    SearchInput,
    StatusBadge,
  ],
  templateUrl: './attendees.html',
  styleUrl: './attendees.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Attendees {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = organizerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly notFound = this.pageState.notFound;
  protected readonly attendees = signal<Attendee[]>([]);
  protected readonly eventTitle = signal('');
  protected readonly searchQuery = signal('');
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly status = signal('');
  protected readonly typeId = signal('');
  protected readonly types = computed(() =>
    Array.from(new Map(this.attendees().map((t) => [t.ticketType.id, t.ticketType.name]))),
  );
  protected clearFilters(): void {
    this.status.set('');
    this.typeId.set('');
    this.searchQuery.set('');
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

    const status = this.status();
    const type = this.typeId();
    return this.attendees().filter((attendee) => {
      if (
        (status && attendee.ticket.status !== status) ||
        (type && attendee.ticketType.id !== type)
      )
        return false;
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

  constructor() {
    effect(() => {
      const organizerId = this.organizerId();
      const eventId = this.eventId();

      if (organizerId && eventId) {
        void this.loadAttendees(organizerId, eventId);
      }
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

  private async loadAttendees(organizerId: string, eventId: string): Promise<void> {
    const requestId = this.pageState.start();
    this.clearFilters();

    try {
      const [eventDetail, attendees] = await Promise.all([
        this.organizerRepository.getEvent(organizerId, eventId),
        this.organizerRepository.listEventAttendees(organizerId, eventId),
      ]);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.pageState.setNotFound(requestId, !eventDetail);
      this.eventTitle.set(eventDetail?.event.title ?? '');
      this.attendees.set(
        attendees.sort((first, second) =>
          first.ticket.holderName.localeCompare(second.ticket.holderName),
        ),
      );
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
