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
import { confirmationLabels } from '../../../core/content/confirmation-labels';
import { appLabels } from '../../../core/content/app-labels';
import { EventDetail, Order, OrderItem, Ticket } from '../../../data-access/models';
import { interrupted } from '../../../data-access/repositories/checkout-intent';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { seatLabel } from '../../../data-access/seating';
import { MockAuth } from '../../../core/auth/mock-auth';
import { BackLink } from '../back-link';
import { AccountLink } from '../account-link';
import { OfflineAccess } from '../wallet';
import { TicketRow } from '../ticket-row';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { ticketClock, ticketState } from '../../../shared/ui/qr-ticket-card/ticket-state';
import { OrderSummary } from '../../../shared/ui/order-summary/order-summary';

@Component({
  selector: 'app-confirmation',
  imports: [
    OfflineAccess,
    EmptyState,
    ErrorState,
    LoadingState,
    RouterLink,
    OrderSummary,
    EventSummary,
    AccountLink,
    BackLink,
    TicketRow,
    StatusBadge,
  ],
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
  protected readonly persisted = this.checkoutRepository.persisted;
  protected readonly interrupted = interrupted;
  protected readonly closing = signal(false);
  protected readonly closeError = signal('');
  protected readonly confirmation = confirmationLabels;
  protected readonly order = signal<Order | null>(null);
  protected readonly orderItems = signal<OrderItem[]>([]);
  private readonly tickets = signal<Ticket[]>([]);
  private readonly now = ticketClock();
  protected readonly date = formatDateEsVe;
  protected readonly passes = computed(() =>
    this.tickets().map((ticket) => ({
      ticket,
      label:
        this.ticketTypeName(ticket.ticketTypeId) + (ticket.seat ? ' · Butaca ' + ticket.seat : ''),
      state: ticketState(ticket, this.eventDetail()?.event, this.now()),
    })),
  );
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = this.pageState.notFound;
  protected readonly isPaid = computed(() => this.order()?.status === 'paid');
  protected readonly hasValidTicket = computed(() =>
    this.passes().some(
      ({ ticket, state }) => ticket.userId === this.order()?.userId && state === 'valid',
    ),
  );
  protected readonly items = computed(() =>
    this.orderItems().map((item) => ({
      label: seatLabel(this.ticketTypeName(item.ticketTypeId), item.seats),
      currency: item.currency,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  );
  protected readonly heading = computed(() => {
    const status = this.order()?.status;
    const labels = this.confirmation;
    switch (status) {
      case 'paid': {
        const issued = this.passes().length;
        const total = this.orderItems().reduce((sum, item) => sum + item.quantity, 0);
        const ready =
          issued > 0 &&
          issued === total &&
          this.passes().every(
            ({ ticket, state }) => ticket.userId === this.order()?.userId && state === 'valid',
          );
        if (!ready)
          return {
            title: 'Detalle de la compra',
            description:
              issued > 0 && issued < total
                ? 'Faltan entradas en esta orden. Puedes informar el problema desde el resumen.'
                : '',
          };
        return issued === 1
          ? {
              title: 'Tu entrada está lista',
              description: 'Al llegar al evento, muestra tu código QR.',
            }
          : { title: labels.paidTitle, description: labels.paidDescription };
      }
      case 'manual_review':
        return {
          title: labels.manualReviewTitle,
          description: this.order()?.holdExpires
            ? 'Tu pago está en revisión. Si vence el plazo de reserva, la butaca se liberará y el organizador deberá verificar el pago.'
            : labels.manualReviewDescription,
        };
      case 'pending':
        if (interrupted(this.order()!))
          return {
            title: 'Compra interrumpida',
            description:
              'No se registró ningún pago. Puedes cancelar este intento y volver a elegir tus entradas.',
          };
        return {
          title: 'Pago pendiente',
          description: 'Consulta el estado en Mis compras antes de volver a pagar.',
        };
      case 'failed':
        return {
          title: 'El pago falló',
          description:
            'No se emitieron entradas. Puedes volver al evento para intentar otra compra.',
        };
      case 'cancelled':
        return { title: 'Orden cancelada', description: 'Esta orden ya no permite el ingreso.' };
      case 'expired':
        if (this.order()?.paymentCheckPending)
          return {
            title: 'La reserva venció',
            description:
              'La butaca se liberó sin emitir entradas. El organizador debe verificar tu pago. No vuelvas a pagar. Puedes informar el problema desde esta orden.',
          };
        return {
          title: 'La orden venció',
          description: 'La reserva terminó. Vuelve al evento para consultar la disponibilidad.',
        };
      case 'refunded':
        return {
          title: 'Pago reembolsado',
          description: 'Las entradas de esta orden ya no permiten el ingreso.',
        };
      default:
        return { title: '', description: '' };
    }
  });
  protected readonly paymentMethodLabel = computed(() => {
    const paymentMethod = this.order()?.paymentMethod;

    return paymentMethod ? this.labels.checkout.paymentMethods[paymentMethod] : 'Sin registrar';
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

  private ticketTypeName(ticketTypeId: string): string {
    return (
      this.eventDetail()?.ticketTypes.find((ticketType) => ticketType.id === ticketTypeId)?.name ??
      ticketTypeId
    );
  }

  protected async cancel(order: Order) {
    if (this.closing()) return;
    this.closing.set(true);
    this.closeError.set('');
    try {
      await this.checkoutRepository.cancelInterrupted(order.id);
      await this.loadConfirmation(order.id);
    } catch {
      this.closeError.set(
        'No pudimos cancelar el intento. Actualiza el estado antes de continuar.',
      );
    } finally {
      this.closing.set(false);
    }
  }

  protected retryLoad(): void {
    this.closeError.set('');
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
        this.pageState.setError(requestId, this.confirmation.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
