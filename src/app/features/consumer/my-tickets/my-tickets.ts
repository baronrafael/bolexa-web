import { OfflineAccess } from '../offline-access/offline-access';
import { WalletAccess } from '../wallet-access';
import { AccountTabs } from '../account-tabs';
import { AccountLink } from '../account-link';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { EmptyWallet } from './empty-wallet';
import { PurchaseList } from './purchase-list';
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
import {
  isEventDay,
  ticketClock,
  ticketState,
} from '../../../shared/ui/qr-ticket-card/ticket-state';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { MockAuth } from '../../../core/auth/mock-auth';
import {
  PurchaseItem,
  TicketsRepository,
  TicketListItemReadModel,
} from '../../../data-access/repositories/tickets-repository';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { TicketRow } from '../ticket-row';

@Component({
  selector: 'app-my-tickets',
  imports: [
    OfflineAccess,
    AccountLink,
    AccountTabs,
    EventSummary,
    PurchaseList,
    EmptyWallet,
    EventPlan,
    TicketInvitations,
    EmptyState,
    ErrorState,
    LoadingState,
    RouterLink,
    TicketRow,
  ],
  templateUrl: './my-tickets.html',
  styleUrl: './my-tickets.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTickets {
  private readonly auth = inject(MockAuth);
  protected readonly access = inject(WalletAccess);
  protected readonly transfers = inject(Transfers);
  private readonly ticketsRepository = inject(TicketsRepository);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly items = signal<TicketListItemReadModel[]>([]);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly now = ticketClock();
  protected readonly purchases = signal<PurchaseItem[]>([]);
  protected readonly tab = computed(() => {
    const view = this.params()?.get('vista');
    if (view === 'compras' && !this.access.online()) return 'activas';
    return view === 'historial' || view === 'compras' ? view : 'activas';
  });
  protected readonly entries = computed(() =>
    this.items().map((item) => {
      const state = ticketState(item.ticket, item.eventDetail?.event, this.now());
      return { ...item, state, active: state === 'valid' || state === 'listed' };
    }),
  );
  protected readonly hasValidTicket = computed(() =>
    this.entries().some((e) => e.state === 'valid'),
  );
  protected readonly activeCount = computed(() => this.entries().filter((e) => e.active).length);
  protected readonly tabs = computed(() => [
    { id: 'activas', name: 'Activas', count: this.activeCount() },
    { id: 'historial', name: 'Historial', count: this.entries().length - this.activeCount() },
    ...(this.access.online()
      ? [{ id: 'compras', name: 'Compras', count: this.purchases().length }]
      : []),
  ]);
  protected readonly groups = computed(() => {
    const active = this.tab() === 'activas';
    const entries = this.entries().filter((e) => e.active === active);
    const groups = new Map<string, typeof entries>();
    for (const entry of entries) {
      const id = entry.ticket.eventId;
      const group = groups.get(id);
      if (group) group.push(entry);
      else groups.set(id, [entry]);
    }
    const result = Array.from(groups, ([id, rows]) => {
      const detail = rows[0].eventDetail;
      const startsAt = detail?.event.startsAt;
      let priority = '';
      if (startsAt && rows.some((row) => row.state === 'valid')) {
        if (isEventDay(startsAt, this.now())) priority = 'Hoy';
        else if (Date.parse(startsAt) < this.now()) priority = 'En curso';
      }
      return { id, rows, detail, priority };
    });
    return active
      ? result.sort((a, b) => Number(!!b.priority) - Number(!!a.priority))
      : result.reverse();
  });
  constructor() {
    effect(() => {
      const userId = this.auth.currentUser().id;

      void this.loadTickets(userId);
    });
  }

  protected retryLoad(): void {
    void this.loadTickets(this.auth.currentUser().id);
  }

  private async loadTickets(userId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const [items, purchases] = await Promise.all([
        this.ticketsRepository.listMyTicketItems(userId),
        this.ticketsRepository.listPurchases(userId),
      ]);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.items.set(items);
      this.purchases.set(purchases);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.items.set([]);
        this.purchases.set([]);
        this.pageState.setError(requestId, this.labels.myTickets.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
