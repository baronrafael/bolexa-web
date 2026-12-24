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
import { EventDetail, Order, OrderItem, PaymentMethod, Ticket } from '../../../data-access/models';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { seatLabel } from '../../../data-access/seating';
import { MockAuth } from '../../../core/auth/mock-auth';
import { CheckoutEventSummary } from '../checkout-page/components/checkout-event-summary/checkout-event-summary';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState } from '../../../shared/ui/page-states';
import { OrderSummary } from '../../../shared/ui/order-summary/order-summary';

@Component({
  selector: 'app-confirmation',
  imports: [EmptyState, LoadingState, RouterLink, OrderSummary, CheckoutEventSummary],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Confirmation {
  private readonly auth = inject(MockAuth);
  private readonly route = inject(ActivatedRoute);
  private readonly checkoutRepository = inject(CheckoutRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly order = signal<Order | null>(null);
  protected readonly orderItems = signal<OrderItem[]>([]);
  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = this.pageState.notFound;
  protected readonly isPaid = computed(() => this.order()?.status === 'paid');
  protected readonly eventDate = computed(() => {
    const event = this.eventDetail()?.event;
    return event ? formatDateEsVe(event.startsAt, { dateStyle: 'medium', timeStyle: 'short' }) : '';
  });
  protected readonly items = computed(() =>
    this.orderItems().map((item) => ({
      label: seatLabel(this.ticketTypeName(item.ticketTypeId), item.seats),
      currency: item.currency,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  );
  protected readonly title = computed(() => {
    const status = this.order()?.status;
    if (!status) return '';
    return {
      paid: this.labels.confirmation.paidTitle,
      manual_review: this.labels.confirmation.manualReviewTitle,
      pending: 'Pago pendiente',
      failed: 'El pago falló',
      cancelled: 'Orden cancelada',
      expired: 'La orden venció',
      refunded: 'Pago reembolsado',
    }[status];
  });
  protected readonly paymentMethodLabel = computed(() => {
    const paymentMethod = this.order()?.paymentMethod;

    return paymentMethod
      ? this.labels.checkout.paymentMethods[paymentMethod as PaymentMethod]
      : '-';
  });

  constructor() {
    effect(() => {
      const orderId = this.routeParams()?.get('orderId');
      const userId = this.auth.currentUser().id;
      if (orderId && userId) {
        void this.loadConfirmation(orderId);
      }
    });
  }

  protected ticketTypeName(ticketTypeId: string): string {
    return (
      this.eventDetail()?.ticketTypes.find((ticketType) => ticketType.id === ticketTypeId)?.name ??
      ticketTypeId
    );
  }

  protected retryLoad(): void {
    const orderId = this.routeParams()?.get('orderId');

    if (orderId) {
      void this.loadConfirmation(orderId);
    }
  }

  private async loadConfirmation(orderId: string): Promise<void> {
    const requestId = this.pageState.start();

    try {
      const confirmation = await this.checkoutRepository.getConfirmation(orderId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      if (
        !confirmation ||
        confirmation.order.eventId !== this.routeParams()?.get('eventId') ||
        confirmation.order.userId !== this.auth.currentUser().id
      ) {
        this.order.set(null);
        this.orderItems.set([]);
        this.tickets.set([]);
        this.eventDetail.set(null);
        this.pageState.setNotFound(requestId);
        return;
      }

      this.order.set(confirmation.order);
      this.orderItems.set(confirmation.orderItems);
      this.tickets.set(confirmation.tickets);
      this.eventDetail.set(confirmation.eventDetail);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.order.set(null);
        this.orderItems.set([]);
        this.tickets.set([]);
        this.eventDetail.set(null);
        this.pageState.setError(requestId, this.labels.confirmation.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
