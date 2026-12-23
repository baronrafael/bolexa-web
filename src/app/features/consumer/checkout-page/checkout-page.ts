import { Location } from '@angular/common';
import { checkoutDefaults, contactErrors, paymentOptions } from '../buyer-details';
import { SeatHoldService } from '../seat-hold';
import { HoldStatus } from '../hold-status';
import { SeatGrid } from '../../../shared/ui/seat-grid/seat-grid';
import { seatLabel } from '../../../data-access/seating';
import { Seats, seatsFromUrl, selectionFromUrl, catalogFilters } from '../ticket-selection';
import { isOnSale } from '../../../data-access/repositories/order-fulfillment';
import {
  ChangeDetectionStrategy,
  ElementRef,
  Injector,
  afterNextRender,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { calculateOrderTotals } from '../../../data-access/pricing/checkout-pricing';
import { EventDetail } from '../../../data-access/models';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import {
  EmptyState,
  LoadingState,
  OrderSummary,
  OrderSummaryItem,
  TicketTypeSelector,
} from '../../../shared/ui';
import { CheckoutActions } from './components/checkout-actions/checkout-actions';
import { CheckoutBuyerForm } from './components/checkout-buyer-form/checkout-buyer-form';
import { CheckoutEventSummary } from './components/checkout-event-summary/checkout-event-summary';
import {
  CheckoutPaymentMethodSelector,
  PaymentOption,
} from './components/checkout-payment-method-selector/checkout-payment-method-selector';

@Component({
  selector: 'app-checkout-page',
  providers: [SeatHoldService],
  imports: [
    HoldStatus,
    SeatGrid,
    CheckoutActions,
    CheckoutBuyerForm,
    CheckoutEventSummary,
    CheckoutPaymentMethodSelector,
    EmptyState,
    LoadingState,
    OrderSummary,
    RouterLink,
    TicketTypeSelector,
  ],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly editing = signal(false);
  protected readonly inventoryNotice = signal('');
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(MockAuth);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly checkoutRepository = inject(CheckoutRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly routeQueryParams = toSignal(this.route.queryParamMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly loadError = this.pageState.errorMessage;
  protected readonly loading = this.pageState.loading;
  protected readonly processing = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly hold = inject(SeatHoldService);
  protected readonly seats = signal<Seats>({});
  protected selectSeats(id: string, codes: string[]) {
    const next = { ...this.seats(), [id]: codes };
    if (!this.hold.reserve(next)) return;
    this.seats.set(next);
    this.updateQuantity(id, codes.length);
  }
  protected readonly quantities = signal<Record<string, number>>({});
  private readonly defaults = checkoutDefaults(this.auth.currentUser());
  protected readonly buyerName = signal(this.defaults.name);
  protected readonly buyerEmail = signal(this.defaults.email);
  protected readonly buyerPhone = signal(this.defaults.phone);
  protected readonly paymentMethod = signal<PaymentOption>(this.defaults.paymentMethod);
  protected readonly paymentReference = signal('');
  protected readonly paymentOptions = paymentOptions;
  protected readonly selectedItems = computed<OrderSummaryItem[]>(() => {
    const eventDetail = this.eventDetail();

    if (!eventDetail) {
      return [];
    }

    return eventDetail.ticketTypes
      .map((ticketType) => ({
        currency: ticketType.currency,
        label: seatLabel(ticketType.name, this.seats()[ticketType.id]),
        quantity: this.quantities()[ticketType.id] ?? 0,
        unitPrice: ticketType.price,
      }))
      .filter((item) => item.quantity > 0);
  });
  protected readonly selectedCount = computed(() =>
    this.selectedItems().reduce((total, item) => total + item.quantity, 0),
  );
  protected readonly totals = computed(() => calculateOrderTotals(this.selectedItems()));
  protected readonly fees = computed(() => this.totals().fees);
  protected readonly total = computed(() => this.totals().total);
  protected readonly selectedCurrency = computed(
    () => this.eventDetail()?.ticketTypes[0]?.currency ?? 'USD',
  );
  protected readonly returnParams = computed(() => ({
    ...catalogFilters(this.routeQueryParams()),
    ...Object.fromEntries(
      Object.entries(this.quantities())
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => [id, this.seats()[id]?.join(',') ?? qty]),
    ),
  }));
  protected readonly requiresPaymentReference = computed(
    () => this.paymentMethod() !== 'manual' && this.paymentMethod() !== 'card',
  );
  protected readonly errors = computed(() =>
    contactErrors(this.buyerName(), this.buyerEmail(), this.buyerPhone()),
  );
  protected readonly paymentReferenceError = computed(() =>
    this.requiresPaymentReference() && !this.paymentReference().trim()
      ? this.labels.checkout.validation.referenceRequired
      : null,
  );
  protected readonly isFormValid = computed(
    () =>
      !this.errors().name &&
      !this.errors().email &&
      !this.errors().phone &&
      !this.paymentReferenceError(),
  );
  protected readonly eventDate = computed(() => {
    const eventDetail = this.eventDetail();

    return eventDetail
      ? formatDateEsVe(eventDetail.event.startsAt, {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : '';
  });

  constructor() {
    effect(() => {
      const eventId = this.routeParams()?.get('eventId');
      const queryParams = this.routeQueryParams();

      if (eventId && queryParams) {
        void this.loadCheckout(eventId, queryParams);
      }
    });
  }

  private readonly location = inject(Location);
  protected updateQuantity(ticketTypeId: string, quantity: number): void {
    this.quantities.update((currentQuantities) => ({
      ...currentQuantities,
      [ticketTypeId]: quantity,
    }));
    const id = this.eventDetail()?.event.id;
    if (id) {
      const url = this.router.createUrlTree(['/checkout', id], {
        queryParams: this.returnParams(),
      });
      this.location.replaceState(this.router.serializeUrl(url), '', this.location.getState());
    }
  }

  protected quantityFor(ticketTypeId: string): number {
    return this.quantities()[ticketTypeId] ?? 0;
  }

  protected updateBuyerName(value: string): void {
    this.buyerName.set(value);
  }

  protected updateBuyerEmail(value: string): void {
    this.buyerEmail.set(value);
  }

  protected updateBuyerPhone(value: string): void {
    this.buyerPhone.set(value);
  }

  protected updatePaymentMethod(method: PaymentOption): void {
    if (method !== this.paymentMethod()) this.paymentReference.set('');
    this.paymentMethod.set(method);
  }

  protected formatMoney(value: number, currency: string): string {
    return formatMoneyEsVe(value, currency);
  }

  protected updatePaymentReference(value: string): void {
    this.paymentReference.set(value);
  }

  protected displayError(errorMessage: string | null): string | null {
    return this.submitted() ? errorMessage : null;
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(
      () => {
        const target = this.host.nativeElement.querySelector<HTMLElement>(selector);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block: 'center' });
      },
      { injector: this.injector },
    );
  }
  protected retry(): void {
    const id = this.routeParams()?.get('eventId');
    const query = this.routeQueryParams();
    if (id && query) void this.loadCheckout(id, query);
  }
  protected async submit(result: 'approved' | 'manual_review' | 'failed'): Promise<void> {
    if (!this.hold.canPay()) return;
    this.submitted.set(true);
    const eventDetail = this.eventDetail();

    if (!eventDetail || this.selectedCount() === 0 || !this.isFormValid() || this.processing()) {
      if (!this.isFormValid()) {
        this.focusAfterRender('input[aria-invalid=true]');
      }

      return;
    }

    const paymentMethod = this.paymentMethod();
    const paymentReference = this.requiresPaymentReference()
      ? this.paymentReference().trim()
      : undefined;
    this.processing.set(true);
    this.error.set(null);

    try {
      const order = await this.checkoutRepository.createOrder({
        eventId: eventDetail.event.id,
        userId: this.auth.currentUser().id,
        holdId: Object.values(this.seats()).some((list) => list?.length)
          ? this.hold.id()
          : undefined,
        buyerName: this.buyerName().trim(),
        buyerEmail: this.buyerEmail().trim(),
        buyerPhone: this.buyerPhone().trim(),
        items: eventDetail.ticketTypes
          .map((ticketType) => ({
            quantity: this.quantities()[ticketType.id] ?? 0,
            ticketTypeId: ticketType.id,
            seats: this.seats()[ticketType.id],
          }))
          .filter((item) => item.quantity > 0),
      });

      const payment = await this.checkoutRepository.payOrder({
        orderId: order.id,
        paymentMethod,
        paymentReference,
        result,
      });

      if (payment.order.status === 'failed') {
        this.error.set(
          'Pago rechazado. Revisa la referencia o cambia el método de pago y vuelve a intentarlo.',
        );
        this.focusAfterRender('[role=alert][tabindex]');
        return;
      }
      await this.router.navigate([
        '/checkout',
        eventDetail.event.id,
        'confirmation',
        payment.order.id,
      ]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : this.labels.checkout.errorTitle);
      this.focusAfterRender('[role=alert][tabindex]');
    } finally {
      this.processing.set(false);
    }
  }

  private async loadCheckout(eventId: string, queryParams: ParamMap): Promise<void> {
    const requestId = this.pageState.start();

    this.error.set(null);
    this.editing.set(false);
    this.inventoryNotice.set('');
    this.paymentReference.set('');
    this.submitted.set(false);
    this.seats.set({});
    this.quantities.set({});

    try {
      const detail = await this.eventsRepository.getEventById(eventId);
      const eventDetail = detail && isOnSale(detail.event) ? detail : null;

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      if (eventDetail && new Set(eventDetail.ticketTypes.map((t) => t.currency)).size > 1) {
        this.eventDetail.set(null);
        this.pageState.setError(
          requestId,
          'La venta está pausada porque hay entradas en distintas monedas. Contacta al organizador.',
        );
        return;
      }
      this.eventDetail.set(eventDetail);

      if (!eventDetail) {
        return;
      }

      const seats = this.hold.open(eventId, seatsFromUrl(eventDetail.ticketTypes, queryParams));
      this.seats.set(seats);
      const restored = selectionFromUrl(eventDetail.ticketTypes, queryParams, seats);
      const filters = catalogFilters(queryParams);
      const requested = queryParams.keys.filter((key) => !Object.hasOwn(filters, key));
      if (requested.length) {
        this.quantities.set(restored);
        if (
          requested.some(
            (id) =>
              !Object.hasOwn(restored, id) ||
              (!seats[id] && Number(queryParams.get(id)) !== restored[id]),
          )
        ) {
          this.editing.set(true);
          this.inventoryNotice.set(
            'La disponibilidad cambió. Revisa las cantidades antes de pagar.',
          );
        }
        return;
      }
      const firstAvailableTicketType = eventDetail.ticketTypes.find(
        (ticketType) =>
          ticketType.status === 'active' && ticketType.quantityTotal > ticketType.quantitySold,
      );

      this.editing.set(!firstAvailableTicketType || !!firstAvailableTicketType.seatsPerRow);
      if (firstAvailableTicketType && !firstAvailableTicketType.seatsPerRow) {
        this.quantities.set({ [firstAvailableTicketType.id]: 1 });
      }
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.eventDetail.set(null);
        this.pageState.setError(requestId, 'No pudimos cargar el evento. Vuelve a intentarlo.');
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
