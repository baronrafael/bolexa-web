import { periods, parsePeriod, Period, salesWindow } from '../sales-window';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  ElementRef,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { OrderStatus, PaymentMethod } from '../../../data-access/models';
import {
  OrganizerOrder,
  OrganizerRepository,
} from '../../../data-access/repositories/organizer-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { normalizeSearch } from '../../../shared/search/normalize-search';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import {
  ActionFeedback,
  ActionFeedbackTone,
} from '../../../shared/ui/action-feedback/action-feedback';
import { EmptyState, LoadingState } from '../../../shared/ui/page-states';
import { SearchInput } from '../../../shared/ui/search-input/search-input';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { CsvExport } from '../components/csv-export';
import { OrganizerEventSubnav } from '../components/organizer-event-subnav/organizer-event-subnav';
import { OrganizerOrderListItem } from '../components/organizer-order-list-item/organizer-order-list-item';

interface FeedbackMessage {
  message: string;
  title: string;
  tone: ActionFeedbackTone;
}

@Component({
  selector: 'app-orders',
  imports: [
    CsvExport,
    ActionFeedback,
    EmptyState,
    LoadingState,
    OrganizerEventSubnav,
    OrganizerOrderListItem,
    SearchInput,
    StatusBadge,
  ],
  templateUrl: './orders.html',
  styleUrl: './orders.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Orders {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly periods = periods;
  protected readonly period = signal<Period>('all');
  protected readonly parsePeriod = parsePeriod;

  protected readonly labels = organizerLabels;
  protected readonly orderStatuses: OrderStatus[] = [
    'pending',
    'paid',
    'manual_review',
    'cancelled',
    'expired',
    'refunded',
    'failed',
  ];
  protected readonly paymentMethods: PaymentMethod[] = [
    'pago_movil',
    'zelle',
    'binance',
    'bank_transfer',
    'manual',
    'card',
  ];
  protected readonly loading = this.pageState.loading;
  protected readonly notFound = this.pageState.notFound;
  protected readonly orders = signal<OrganizerOrder[]>([]);
  protected readonly feedback = signal<FeedbackMessage | null>(null);
  protected readonly reviewingOrderId = signal<string | null>(null);
  protected readonly eventTitle = signal('');
  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<OrderStatus | ''>('');
  protected readonly paymentMethodFilter = signal<PaymentMethod | ''>('');
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly manualReviewCount = computed(
    () => this.orders().filter((entry) => entry.order.status === 'manual_review').length,
  );
  protected readonly filteredOrders = computed(() => {
    const included = salesWindow(this.period());
    const query = normalizeSearch(this.searchQuery());
    const status = this.statusFilter();
    const paymentMethod = this.paymentMethodFilter();

    return this.orders().filter((entry) => {
      const searchable = normalizeSearch(
        `${entry.order.id} ${entry.buyer.name} ${entry.buyer.email} ${entry.order.paymentReference ?? ''}`,
      );

      return (
        included(entry.order.createdAt) &&
        (!query || searchable.includes(query)) &&
        (!status || entry.order.status === status) &&
        (!paymentMethod || entry.order.paymentMethod === paymentMethod)
      );
    });
  });

  protected readonly csvRows = computed(() => [
    [
      'Orden',
      'Fecha ISO',
      'Comprador',
      'Correo',
      'Estado',
      'Método',
      'Referencia',
      'Entradas solicitadas',
      'Emitidas',
      'Moneda',
      'Subtotal',
      'Comisión',
      'Total',
    ],
    ...this.filteredOrders().map((entry) => {
      const { order, buyer } = entry;
      return [
        order.id,
        order.createdAt,
        buyer.name,
        buyer.email,
        this.labels.shared.statusBadge.order[order.status],
        this.paymentMethodLabel(order.paymentMethod),
        order.paymentReference ?? '',
        this.itemCount(entry),
        this.ticketCount(entry),
        order.currency,
        order.subtotal,
        order.fees,
        order.total,
      ];
    }),
  ]);
  protected clearFilters(): void {
    this.period.set('all');
    this.searchQuery.set('');
    this.statusFilter.set('');
    this.paymentMethodFilter.set('');
  }
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('reviewDialog');
  protected readonly decision = signal<{
    entry: OrganizerOrder;
    action: 'approve' | 'reject';
  } | null>(null);
  protected requestReview(orderId: string, action: 'approve' | 'reject'): void {
    const entry = this.orders().find(
      (e) => e.order.id === orderId && e.order.status === 'manual_review',
    );
    if (!entry || this.reviewingOrderId()) return;
    this.decision.set({ entry, action });
    this.dialog().nativeElement.showModal();
  }
  protected confirmReview(): void {
    const choice = this.decision();
    this.dialog().nativeElement.close();
    if (choice && choice.entry.order.eventId === this.eventId())
      void this.reviewManualOrder(choice.entry.order.id, choice.action);
  }
  constructor() {
    effect(() => {
      this.eventId();
      const dialog = this.dialog().nativeElement;
      if (dialog.open) dialog.close();
      this.decision.set(null);
      this.period.set(parsePeriod(this.params()?.get('period')));
      this.searchQuery.set(this.params()?.get('order') ?? '');
      this.updateStatusFilter(this.params()?.get('status') ?? '');
      this.paymentMethodFilter.set('');
      this.feedback.set(null);
    });
    effect(() => {
      const organizerId = this.organizerId();
      const eventId = this.eventId();

      if (organizerId && eventId) {
        void this.loadOrders(organizerId, eventId);
      }
    });
  }

  protected updateStatusFilter(value: string): void {
    this.statusFilter.set(
      this.orderStatuses.includes(value as OrderStatus) ? (value as OrderStatus) : '',
    );
  }

  protected updatePaymentMethodFilter(value: string): void {
    this.paymentMethodFilter.set(
      this.paymentMethods.includes(value as PaymentMethod) ? (value as PaymentMethod) : '',
    );
  }

  protected paymentMethodLabel(paymentMethod?: PaymentMethod): string {
    return paymentMethod
      ? this.labels.checkout.paymentMethods[paymentMethod]
      : this.labels.organizerOrders.noPaymentMethod;
  }

  protected ticketCount(entry: OrganizerOrder): number {
    return entry.tickets.length;
  }

  protected itemCount(entry: OrganizerOrder): number {
    return entry.items.reduce((total, item) => total + item.quantity, 0);
  }

  protected formatDate(value: string): string {
    return formatDateEsVe(value, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  protected readonly formatMoney = formatMoneyEsVe;

  protected isReviewing(orderId: string): boolean {
    return this.reviewingOrderId() === orderId;
  }

  private async loadOrders(organizerId: string, eventId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const [eventDetail, orders] = await Promise.all([
        this.organizerRepository.getEvent(organizerId, eventId),
        this.organizerRepository.listEventOrders(organizerId, eventId),
      ]);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.pageState.setNotFound(requestId, !eventDetail);
      this.eventTitle.set(eventDetail?.event.title ?? '');
      this.orders.set(orders);
    } finally {
      this.pageState.finish(requestId);
    }
  }

  private async reviewManualOrder(orderId: string, action: 'approve' | 'reject'): Promise<void> {
    const organizerId = this.organizerId();
    const eventId = this.eventId();

    if (!organizerId || !eventId || this.reviewingOrderId()) {
      return;
    }

    this.feedback.set(null);
    this.reviewingOrderId.set(orderId);

    try {
      const updatedOrder =
        action === 'approve'
          ? await this.organizerRepository.approveManualReviewOrder(organizerId, eventId, orderId)
          : await this.organizerRepository.rejectManualReviewOrder(organizerId, eventId, orderId);

      if (eventId !== this.eventId()) return;
      if (!updatedOrder) {
        throw new Error('Order was not updated.');
      }

      this.replaceOrder(updatedOrder);
      this.feedback.set({
        message:
          action === 'approve'
            ? this.labels.organizerOrders.manualReview.approvedMessage
            : this.labels.organizerOrders.manualReview.rejectedMessage,
        title:
          action === 'approve'
            ? this.labels.organizerOrders.manualReview.approvedTitle
            : this.labels.organizerOrders.manualReview.rejectedTitle,
        tone: 'success',
      });
    } catch {
      if (eventId !== this.eventId()) return;
      this.feedback.set({
        message: this.labels.organizerOrders.manualReview.failedMessage,
        title: this.labels.organizerOrders.manualReview.failedTitle,
        tone: 'error',
      });
    } finally {
      this.reviewingOrderId.set(null);
    }
  }

  private replaceOrder(updatedOrder: OrganizerOrder): void {
    this.orders.update((orders) =>
      orders.map((entry) => (entry.order.id === updatedOrder.order.id ? updatedOrder : entry)),
    );
  }
}
