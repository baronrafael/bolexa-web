import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { PaymentStamp } from '../payment-stamp/payment-stamp';
import { PurchaseSafety } from '../purchase-safety';
import { Location } from '@angular/common';
import { type BuyerContact, checkoutDefaults, contactErrors } from '../buyer-details';
import { SeatHoldService } from '../seat-hold';
import { HoldStatus } from '../hold-status';
import { TicketOptions } from '../ticket-options/ticket-options';
import { catalogFilters } from '../../../core/navigation/catalog-filters';
import { canPreload } from '../../../core/navigation/purchase-pages';
import { createTicketSelection, ticketCurrencyError, type TicketChange } from '../ticket-selection';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  inject,
  input,
  PendingTasks,
  untracked,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, convertToParamMap, ParamMap, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { availableQuantity, isOnSale } from '../../../data-access/event-availability';
import {
  InventoryChanged,
  QuoteChanged,
  ReferenceConflict,
} from '../../../data-access/repositories/checkout-intent';
import type { EventDetail, Order, PaymentMethod } from '../../../data-access/models';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState } from '../../../shared/ui/page-states';
import { CheckoutProgress } from '../checkout-progress/checkout-progress';
import { SalePass } from '../../../shared/ui/sale-pass/sale-pass';
import { TrackLanes } from '../../../shared/ui/track-lanes/track-lanes';
import { OrderSummary } from '../../../shared/ui/order-summary/order-summary';
import { CheckoutActions } from './components/checkout-actions/checkout-actions';
import { BuyerContactFields } from '../buyer-contact-fields/buyer-contact-fields';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { CheckoutPaymentMethodSelector } from './components/checkout-payment-method-selector/checkout-payment-method-selector';

@Component({
  selector: 'app-checkout-page',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
  providers: [SeatHoldService],
  imports: [
    CheckoutProgress,
    SalePass,
    TrackLanes,
    PaymentStamp,
    PurchaseSafety,
    HoldStatus,
    TicketOptions,
    CheckoutActions,
    BuyerContactFields,
    EventSummary,
    CheckoutPaymentMethodSelector,
    EmptyState,
    ErrorState,
    OrderSummary,
    RouterLink,
  ],
  templateUrl: './checkout-page.html',
  styleUrls: ['./checkout-page.scss', './booking.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutPage {
  // The queue already has this view. Read it on navigation only, so inventory changes
  // in another tab cannot reset the buyer's selection or form.
  readonly initialDetail = input<EventDetail | null>(null);
  private readonly focusAfterRender = injectFocusAfterRender();
  protected readonly editing = signal(false);
  protected readonly inventoryNotice = signal('');
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly auth = inject(MockAuth);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly checkoutRepository = inject(CheckoutRepository);
  protected readonly persisted = this.checkoutRepository.persisted;
  protected readonly recorded = signal<Order | null>(null);
  protected readonly previousAmount = signal('');
  private attemptId = '';
  private leavingDuringPayment = false;
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly routeQueryParams = toSignal(this.route.queryParamMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly loadError = this.pageState.errorMessage;
  protected readonly loading = this.pageState.loading;
  protected readonly processing = signal(false);
  protected readonly submitted = signal(false);
  protected readonly contactChecked = signal(false);
  protected readonly paymentStarted = signal(false);
  protected readonly error = signal<{
    message: string;
    referenceInUse?: boolean;
    declined?: boolean;
  } | null>(null);
  protected readonly hold = inject(SeatHoldService);
  protected readonly selection = createTicketSelection(this.eventDetail, this.hold);
  private readonly defaults = checkoutDefaults(this.auth.currentUser());
  protected readonly contact = signal<BuyerContact>(this.defaults);
  protected readonly paymentMethod = signal<PaymentMethod>(this.defaults.paymentMethod);
  protected readonly paymentReference = signal('');
  private hasUnsavedData() {
    const contact = this.contact();
    return (
      !this.recorded() &&
      (this.processing() ||
        this.paymentReference().trim().length > 0 ||
        this.paymentMethod() !== this.defaults.paymentMethod ||
        contact.name !== this.defaults.name ||
        contact.email !== this.defaults.email ||
        contact.phone !== this.defaults.phone)
    );
  }
  beforeUnload(event: BeforeUnloadEvent) {
    if (!this.hasUnsavedData()) return;
    if (this.processing()) this.leavingDuringPayment = true;
    event.preventDefault();
  }
  canLeave() {
    if (!this.hasUnsavedData()) return true;
    const leave = window.confirm(
      this.processing()
        ? 'El pago sigue en curso. Si sales, revisa tus compras antes de volver a pagar. ¿Salir de la compra?'
        : 'Se perderán los datos que escribiste en esta compra. ¿Salir de la compra?',
    );
    if (leave && this.processing()) this.leavingDuringPayment = true;
    return leave;
  }
  protected readonly returnParams = computed(() => ({
    ...catalogFilters(this.routeQueryParams()),
    ...this.selection.params(),
  }));
  protected readonly requiresPaymentReference = computed(
    () => this.paymentMethod() !== 'manual' && this.paymentMethod() !== 'card',
  );
  protected readonly errors = computed(() => contactErrors(this.contact()));
  protected readonly paymentReferenceError = computed(() =>
    this.requiresPaymentReference() && !this.paymentReference().trim()
      ? this.labels.checkout.validation.referenceRequired
      : null,
  );
  private readonly contactInvalid = computed(() => Object.values(this.errors()).some(Boolean));
  protected readonly isFormValid = computed(
    () => !this.contactInvalid() && !this.paymentReferenceError(),
  );
  protected readonly step = computed(() => {
    if (this.editing()) return 'selection';
    if (this.contactInvalid()) return 'contact';
    if (!this.paymentStarted() && !this.paymentReference().trim()) return 'payment';
    return this.paymentReferenceError() ? 'reference' : 'approve';
  });

  protected advance(toggle: HTMLElement) {
    if (this.previousAmount() || this.recorded() || this.processing()) return;
    switch (this.step()) {
      case 'selection':
        this.finishEditing(toggle);
        return;
      case 'contact':
        this.contactChecked.set(true);
        this.focusAfterRender('app-buyer-contact-fields input[aria-invalid=true]');
        return;
      case 'payment':
        this.paymentStarted.set(true);
        this.focusAfterRender('#checkout-payment', 'start');
        return;
      case 'reference':
        this.focusAfterRender('input[name=reference]');
        return;
      case 'approve':
        void this.submit('approved');
    }
  }

  private readonly tasks = inject(PendingTasks);
  constructor() {
    effect(() => {
      const eventId = this.routeParams()?.get('eventId');
      const queryParams = this.routeQueryParams();

      if (eventId && queryParams) {
        untracked(() => this.tasks.run(() => this.loadCheckout(eventId, queryParams)));
      }
    });
  }

  protected async updateSelection(change: TicketChange) {
    const id = this.eventDetail()?.event.id;
    if (!id || !(await this.selection.update(change))) return;
    this.inventoryNotice.set('');
    this.syncSelectionUrl(id);
  }

  private syncSelectionUrl(id: string) {
    if (this.destroyRef.destroyed || this.eventDetail()?.event.id !== id) return;
    // An explicitly emptied cart must survive reloads. A direct link has its own default.
    const queryParams = this.selection.count()
      ? this.returnParams()
      : { ...this.returnParams(), selection: 'empty' };
    const url = this.router.createUrlTree(['/checkout', id], { queryParams });
    this.location.replaceState(this.router.serializeUrl(url), '', this.location.getState());
  }

  protected finishEditing(toggle: HTMLElement) {
    this.editing.set(false);
    toggle.focus({ preventScroll: true });
    toggle.scrollIntoView?.({ block: 'nearest' });
  }

  protected updatePaymentMethod(method: PaymentMethod): void {
    this.paymentStarted.set(true);
    if (method !== this.paymentMethod()) this.updateReference('');
    this.paymentMethod.set(method);
  }

  protected updateReference(value: string) {
    this.paymentReference.set(value);
    if (this.error()?.referenceInUse || this.error()?.declined) this.error.set(null);
  }

  protected readonly formatMoney = formatMoneyEsVe;

  protected patchContact(change: Partial<BuyerContact>) {
    this.contact.update((contact) => ({ ...contact, ...change }));
  }

  // A failed dynamic import can remain cached for the lifetime of the document.
  protected reloadPage(): void {
    window.location.reload();
  }

  protected retry(): void {
    const id = this.routeParams()?.get('eventId');
    const query = this.routeQueryParams();
    if (id && query) void this.loadCheckout(id, query);
  }
  protected async submit(result: 'approved' | 'manual_review' | 'failed'): Promise<void> {
    if (this.previousAmount() || this.recorded() || !this.hold.canPay()) return;
    this.submitted.set(true);
    const eventDetail = this.eventDetail();

    if (!eventDetail || !this.selection.count() || !this.isFormValid() || this.processing()) {
      if (!this.isFormValid()) {
        this.focusAfterRender('input[aria-invalid=true]');
      }

      return;
    }

    const paymentMethod = this.paymentMethod();
    const paymentReference = this.requiresPaymentReference()
      ? this.paymentReference().trim()
      : undefined;
    this.leavingDuringPayment = false;
    this.processing.set(true);
    this.error.set(null);
    this.inventoryNotice.set('');

    try {
      // A queued sale already recovers the order by its pass. Each new turn is independent.
      if (!eventDetail.event.requiresQueue) {
        const state = this.location.getState() as Record<string, unknown>;
        this.location.replaceState(this.location.path(true), '', {
          ...state,
          checkoutAttempt: this.attemptId,
        });
      }
      // Only warm the module cache. Confirmation still requires a saved order.
      if (result !== 'failed' && canPreload())
        this.document.dispatchEvent(new Event('bolexa:prepare-receipt'));
      const order = await this.checkoutRepository.placeOrder({
        attemptId: this.attemptId,
        quote: {
          ...this.selection.totals(),
          unitPrices: Object.fromEntries(eventDetail.ticketTypes.map((t) => [t.id, t.price])),
        },
        paymentMethod,
        paymentReference,
        result,
        eventId: eventDetail.event.id,
        userId: this.auth.currentUser().id,
        holdId: this.selection.orderItems().some((item) => item.seats?.length)
          ? this.hold.id()
          : undefined,
        buyerName: this.contact().name.trim(),
        buyerEmail: this.contact().email.trim(),
        buyerPhone: this.contact().phone.trim(),
        items: this.selection.orderItems(),
      });

      if (order.status === 'failed') {
        this.error.set({
          declined: true,
          message: this.requiresPaymentReference()
            ? 'Revisa la referencia o cambia el método de pago.'
            : 'Cambia el método de pago o vuelve a intentarlo.',
        });
        this.focusAfterRender('#checkout-declined', 'start');
        return;
      }
      this.recorded.set(order);
      // Pushing a receipt while a reload is starting can erase the history entry
      // with the attempt ID. If the buyer stayed, recorded() offers the same receipt.
      if (this.leavingDuringPayment || this.destroyRef.destroyed) return;
      // Navigation is recoverable and never changes the outcome of a purchase.
      await this.router
        .navigate(['/checkout', order.eventId, 'confirmation', order.id])
        .catch(() => false);
    } catch (error) {
      if (this.recorded() || this.destroyRef.destroyed || this.eventDetail() !== eventDetail)
        return;
      if (error instanceof InventoryChanged) {
        // Reconcile the current basket, including edits since navigation. Never retry payment automatically.
        const query = convertToParamMap(this.selection.params());
        this.eventDetail.set(this.eventsRepository.toEventDetail(eventDetail.event));
        await this.selection.restore(query);
        this.syncSelectionUrl(eventDetail.event.id);
        this.inventoryNotice.set(error.message);
        this.editing.set(true);
      } else if (error instanceof QuoteChanged) {
        const before = this.selection.totals();
        this.previousAmount.set(this.formatMoney(before.total, before.currency));
        this.eventDetail.set({ ...eventDetail, ticketTypes: error.ticketTypes });
      } else {
        this.error.set({
          message: error instanceof Error ? error.message : this.labels.checkout.errorTitle,
          referenceInUse: error instanceof ReferenceConflict,
        });
      }
      this.focusAfterRender('[role=alert][tabindex]');
    } finally {
      this.processing.set(false);
    }
  }

  private async loadCheckout(eventId: string, queryParams: ParamMap): Promise<void> {
    const requestId = this.pageState.start();

    this.error.set(null);
    this.previousAmount.set('');
    const history = this.location.getState() as { checkoutAttempt?: string } | null;
    this.attemptId = history?.checkoutAttempt || crypto.randomUUID();
    this.recorded.set(this.checkoutRepository.previous(eventId, this.attemptId) ?? null);
    this.editing.set(false);
    this.inventoryNotice.set('');
    this.paymentReference.set('');
    this.submitted.set(false);
    this.paymentStarted.set(false);
    this.contactChecked.set(false);
    this.selection.reset();

    try {
      if (this.recorded()) return;
      const snapshot = this.initialDetail();
      const detail =
        snapshot?.event.id === eventId
          ? snapshot
          : await this.eventsRepository.getEventById(eventId);
      const eventDetail = detail && isOnSale(detail.event) ? detail : null;

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      const currencyError = eventDetail && ticketCurrencyError(eventDetail.ticketTypes);
      if (currencyError) {
        this.eventDetail.set(null);
        this.pageState.setError(requestId, currencyError);
        return;
      }
      this.eventDetail.set(eventDetail);

      if (!eventDetail) {
        return;
      }

      await this.selection.restore(queryParams);
      if (!this.pageState.isCurrent(requestId)) return;
      if (queryParams.get('selection') === 'empty' && !this.selection.count()) {
        this.editing.set(true);
        return;
      }
      // Campaign and discovery parameters do not describe inventory. Still flag a
      // removed ticket type even when it is no longer present in the catalog.
      const requested = queryParams.keys.filter(
        (key) =>
          /^(tt-|ticket-type-)/.test(key) ||
          eventDetail.ticketTypes.some((type) => type.id === key),
      );
      if (requested.length) {
        const restored = this.selection.params();
        if (
          requested.some(
            (key) =>
              !Object.hasOwn(restored, key) || String(restored[key]) !== queryParams.get(key),
          )
        ) {
          this.editing.set(true);
          this.inventoryNotice.set(
            'La disponibilidad cambió. Revisa las cantidades antes de pagar.',
          );
        }
        return;
      }
      const first = eventDetail.ticketTypes.find((type) => availableQuantity(type) > 0);
      if (first && !first.seatsPerRow) {
        await this.selection.update({ id: first.id, value: 1 });
      } else {
        this.editing.set(true);
      }
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.eventDetail.set(null);
        this.pageState.setError(
          requestId,
          'Reintenta para consultar el evento con la misma selección.',
        );
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
