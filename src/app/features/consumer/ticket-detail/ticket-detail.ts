import { EventPlan } from '../event-plan';
import { Transfers } from '../../../data-access/repositories/transfers';
import { TicketInvitations } from '../ticket-invitations';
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
import { appLabels } from '../../../core/content/app-labels';
import { MockAuth } from '../../../core/auth/mock-auth';
import {
  TicketListItemReadModel,
  TicketsRepository,
} from '../../../data-access/repositories/tickets-repository';
import { ticketState } from '../../../shared/ui/qr-ticket-card/ticket-state';
import { map, timer } from 'rxjs';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState } from '../../../shared/ui/page-states';
import { QrTicketCard } from '../../../shared/ui/qr-ticket-card/qr-ticket-card';

@Component({
  selector: 'app-ticket-detail',
  imports: [EventPlan, TicketInvitations, EmptyState, LoadingState, QrTicketCard, RouterLink],
  templateUrl: './ticket-detail.html',
  styleUrl: './ticket-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketDetail {
  private readonly route = inject(ActivatedRoute);
  protected readonly transfers = inject(Transfers);
  private readonly auth = inject(MockAuth);
  private readonly ticketsRepository = inject(TicketsRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = computed(() => !this.current());
  private readonly now = toSignal(timer(0, 30000).pipe(map(() => Date.now())), {
    initialValue: Date.now(),
  });
  private readonly items = signal<TicketListItemReadModel[]>([]);
  protected readonly current = computed(() =>
    this.items().find((item) => item.ticket.id === this.routeParams()?.get('ticketId')),
  );
  protected readonly state = computed(() => {
    const item = this.current();
    return item ? ticketState(item.ticket, item.eventDetail?.event, this.now()) : 'unavailable';
  });
  protected readonly canList = computed(() => {
    const item = this.current();
    return (
      this.state() === 'valid' &&
      !item?.ticket.invitation &&
      Date.parse(item?.eventDetail?.event.startsAt ?? '') > this.now()
    );
  });
  protected readonly active = computed(() =>
    this.items().filter(
      (item) =>
        item.ticket.eventId === this.current()?.ticket.eventId &&
        ticketState(item.ticket, item.eventDetail?.event, this.now()) === 'valid',
    ),
  );
  protected readonly index = computed(() =>
    this.active().findIndex((item) => item.ticket.id === this.current()?.ticket.id),
  );
  constructor() {
    effect(() => {
      void this.loadTicket(this.auth.currentUser().id);
    });
  }

  protected retryLoad(): void {
    void this.loadTicket(this.auth.currentUser().id);
  }

  private async loadTicket(userId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const items = await this.ticketsRepository.listMyTicketItems(userId);
      if (!this.pageState.isCurrent(requestId)) return;
      this.items.set(items);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.items.set([]);
        this.pageState.setError(requestId, this.labels.ticketDetail.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
