import { needsReview } from '../../../data-access/payment-review';
import { ReferenceConflict } from '../../../data-access/repositories/checkout-intent';
import { injectEventOperations } from '../event-operations';
import { periods, parsePeriod, Period, salesWindow } from '../sales-window';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Injector,
  Component,
  computed,
  effect,
  inject,
  signal,
  ElementRef,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { OrderStatus, PaymentMethod } from '../../../data-access/models';
import {
  OrganizerOrder,
  OrganizerRepository,
} from '../../../data-access/repositories/organizer-repository';
import {
  formatDateEsVe,
  formatMoneyEsVe,
  normalizeSearch,
} from '../../../shared/formatting/formatters';
import {
  ActionFeedback,
  ActionFeedbackTone,
} from '../../../shared/ui/action-feedback/action-feedback';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { OrganizerListTools } from '../components/organizer-list-tools/organizer-list-tools';
import { CsvExport } from '../components/csv-export';
import { OrganizerOrderListItem } from '../components/organizer-order-list-item/organizer-order-list-item';

type ReviewAction = 'approve' | 'reject' | 'close';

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
    ErrorState,
    LoadingState,
    OrganizerOrderListItem,
    OrganizerListTools,
  ],
  templateUrl: './orders.html',
  styleUrl: './orders.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Orders {
  protected readonly data = injectEventOperations('orders');
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParamMap);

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
  protected readonly feedback = signal<FeedbackMessage | null>(null);
  protected readonly reviewingOrderId = signal<string | null>(null);
  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<OrderStatus | ''>('');
  protected readonly paymentMethodFilter = signal<PaymentMethod | ''>('');
  protected readonly manualReviewCount = computed(
    () => this.data.orders().filter((entry) => needsReview(entry.order)).length,
  );
  protected readonly filteredOrders = computed(() => {
    const included = salesWindow(this.period());
    const query = normalizeSearch(this.searchQuery());
    const linkedOrder =
      this.params()?.get('order') === this.searchQuery() ? this.searchQuery() : null;
    const status = this.statusFilter();
    const paymentMethod = this.paymentMethodFilter();

    return this.data.orders().filter((entry) => {
      if (
        !included(entry.order.createdAt) ||
        (status &&
          (status === 'manual_review'
            ? !needsReview(entry.order)
            : entry.order.status !== status)) ||
        (paymentMethod && entry.order.paymentMethod !== paymentMethod)
      )
        return false;
      if (!query) return true;
      if (linkedOrder) return entry.order.id === linkedOrder;
      return normalizeSearch(
        `${entry.order.id} ${entry.buyer.name} ${entry.buyer.email} ${entry.order.paymentReference ?? ''}`,
      ).includes(query);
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
  protected readonly activeFilters = computed(() => {
    const method = this.paymentMethodFilter(),
      status = this.statusFilter();
    return [
      status ? this.labels.shared.statusBadge.order[status] : '',
      method ? this.paymentMethodLabel(method) : '',
      this.period() === 'all'
        ? ''
        : this.periods.find((option) => option.id === this.period())!.label,
    ].filter(Boolean);
  });
  protected clearFilters(status: OrderStatus | '' = ''): void {
    this.period.set('all');
    this.searchQuery.set('');
    this.statusFilter.set(status);
    if (this.params()?.keys.length)
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { order: null, period: null, status: status || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    this.paymentMethodFilter.set('');
  }
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('reviewDialog');
  protected readonly decision = signal<{
    entry: OrganizerOrder;
    action: ReviewAction;
  } | null>(null);
  protected requestReview(orderId: string, action: ReviewAction): void {
    const entry = this.data.orders().find((e) => e.order.id === orderId && needsReview(e.order));
    if (
      !entry ||
      this.reviewingOrderId() ||
      !!entry.order.paymentCheckPending !== (action === 'close')
    )
      return;
    this.decision.set({ entry, action });
    afterNextRender(
      () => {
        const dialog = this.dialog().nativeElement;
        if (this.decision() && !dialog.open) {
          dialog.showModal();
          dialog.scrollTop = 0;
        }
      },
      { injector: this.injector },
    );
  }
  protected confirmReview(): void {
    const choice = this.decision();
    this.dialog().nativeElement.close();
    if (choice && choice.entry.order.eventId === this.data.eventId())
      void this.reviewManualOrder(choice.entry.order.id, choice.action);
  }
  private showChange(order: OrganizerOrder['order']) {
    this.feedback.set({
      tone: 'info',
      title: 'La orden cambió',
      message: order.paymentCheckPending
        ? 'La reserva venció. Verifica el pago antes de cerrar la revisión.'
        : 'La orden ya se resolvió en otra pestaña. Estado actual · ' +
          this.labels.shared.statusBadge.order[order.status],
    });
  }

  constructor() {
    effect(() => {
      const choice = this.decision();
      if (!choice) return;
      const current = this.data.orders().find((e) => e.order.id === choice.entry.order.id);
      if (current && current.order.status !== choice.entry.order.status) {
        this.dialog().nativeElement.close();
        this.decision.set(null);
        this.showChange(current.order);
      }
    });
    effect(() => {
      this.data.eventId();
      const dialog = this.dialog().nativeElement;
      if (dialog.open) dialog.close();
      this.decision.set(null);
      this.period.set(parsePeriod(this.params()?.get('period')));
      this.searchQuery.set(this.params()?.get('order') ?? '');
      this.updateStatusFilter(this.params()?.get('status') ?? '');
      this.paymentMethodFilter.set('');
      this.feedback.set(null);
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

  private async reviewManualOrder(orderId: string, action: ReviewAction): Promise<void> {
    const organizerId = this.data.organizerId();
    const eventId = this.data.eventId();

    if (!organizerId || !eventId || this.reviewingOrderId()) {
      return;
    }

    this.feedback.set(null);
    this.reviewingOrderId.set(orderId);

    try {
      const updatedOrder =
        action === 'approve'
          ? await this.organizerRepository.approveManualReviewOrder(organizerId, eventId, orderId)
          : action === 'close'
            ? await this.organizerRepository.closeExpiredReview(organizerId, eventId, orderId)
            : await this.organizerRepository.rejectManualReviewOrder(organizerId, eventId, orderId);

      if (eventId !== this.data.eventId()) return;
      if (!updatedOrder) {
        throw new Error('Order was not updated.');
      }

      this.replaceOrder(updatedOrder);
      if (!updatedOrder.applied) return this.showChange(updatedOrder.order);
      if (action === 'close') {
        this.feedback.set({
          tone: 'success',
          title: 'Revisión cerrada',
          message: 'La orden se canceló sin emitir entradas.',
        });
        return;
      }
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
    } catch (error) {
      if (eventId !== this.data.eventId()) return;
      this.feedback.set({
        message:
          error instanceof ReferenceConflict
            ? error.message
            : this.labels.organizerOrders.manualReview.failedMessage,
        title: this.labels.organizerOrders.manualReview.failedTitle,
        tone: 'error',
      });
    } finally {
      this.reviewingOrderId.set(null);
    }
  }

  private replaceOrder(updatedOrder: OrganizerOrder): void {
    this.data.orders.update((orders) =>
      orders.map((entry) => (entry.order.id === updatedOrder.order.id ? updatedOrder : entry)),
    );
  }
}
