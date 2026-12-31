import { OfflineAccess } from '../offline-access/offline-access';
import { WalletAccess } from '../wallet-access';
import { AccountLink } from '../account-link';
import { TicketPager, TicketPosition } from '../../../shared/ui/qr-ticket-card/ticket-pager';
import { EventPlan } from '../event-plan';
import { Transfers } from '../../../data-access/repositories/transfers';
import { TicketTransfer } from './ticket-transfer';
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ticketDetailLabels } from '../../../core/content/ticket-detail-labels';
import { MockAuth } from '../../../core/auth/mock-auth';
import {
  TicketListItemReadModel,
  TicketsRepository,
} from '../../../data-access/repositories/tickets-repository';
import { ticketClock, ticketState } from '../../../shared/ui/qr-ticket-card/ticket-state';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { QrTicketCard } from '../../../shared/ui/qr-ticket-card/qr-ticket-card';

@Component({
  selector: 'app-ticket-detail',
  imports: [
    OfflineAccess,
    AccountLink,
    TicketPager,
    EventPlan,
    TicketTransfer,
    EmptyState,
    ErrorState,
    LoadingState,
    QrTicketCard,
    RouterLink,
  ],
  templateUrl: './ticket-detail.html',
  styleUrl: './ticket-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketDetail {
  private readonly route = inject(ActivatedRoute);
  protected readonly transfers = inject(Transfers);
  private readonly auth = inject(MockAuth);
  protected readonly access = inject(WalletAccess);
  private readonly ticketsRepository = inject(TicketsRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();
  private readonly focus = injectFocusAfterRender();
  private focusTransferId?: string;
  protected readonly infoOpen = linkedSignal({
    source: this.routeParams,
    computation: () => false,
  });
  protected readonly cancelled = linkedSignal({
    source: this.routeParams,
    computation: () => false,
  });

  protected readonly labels = ticketDetailLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  private readonly now = ticketClock();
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
  protected readonly position = computed<TicketPosition | null>(() => {
    const current = this.current();
    if (!current || this.state() !== 'valid') return null;
    const active = this.items().filter(
      (item) =>
        item.ticket.eventId === current.ticket.eventId &&
        ticketState(item.ticket, item.eventDetail?.event, this.now()) === 'valid',
    );
    if (active.length < 2) return null;
    const index = active.indexOf(current);
    return {
      number: index + 1,
      count: active.length,
      previous: active[index - 1]?.ticket.id,
      next: active[index + 1]?.ticket.id,
    };
  });

  constructor() {
    effect(() => {
      void this.loadTicket(this.auth.currentUser().id);
    });
  }

  protected onTransfer(id: string, action: 'invite' | 'cancel') {
    if (this.routeParams()?.get('ticketId') !== id) return;
    this.cancelled.set(action === 'cancel');
    // Storage may finish before or after the wallet has refreshed its items.
    const alreadyUpdated = !!this.current()?.ticket.invitation === (action === 'invite');
    if (this.loading() || !alreadyUpdated) this.focusTransferId = id;
    else this.focus('[data-transfer-focus]');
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
        this.pageState.setError(requestId, this.labels.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
      if (this.pageState.isCurrent(requestId) && this.focusTransferId) {
        if (this.current()?.ticket.id === this.focusTransferId) this.focus('[data-transfer-focus]');
        this.focusTransferId = undefined;
      }
    }
  }
}
