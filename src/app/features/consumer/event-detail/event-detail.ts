import { SimpleAdmission } from './simple-admission/simple-admission';
import { EventPoster } from '../event-poster/event-poster';
import { RelatedEvents } from './related-events';
import { mappedTiers } from '../../../shared/ui/zone-map/mapped-tiers';
import { ZoneMap } from '../../../shared/ui/zone-map/zone-map';
import { SeatHoldService } from '../seat-hold';
import { HoldStatus } from '../hold-status';
import { TicketOptions } from '../ticket-options/ticket-options';
import { createTicketSelection, ticketCurrencyError, type TicketChange } from '../ticket-selection';
import { lowestAvailable } from '../../../shared/search/event-discovery';
import {
  ElementRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  PendingTasks,
  untracked,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { catalogFilters } from '../../../core/navigation/catalog-filters';
import { preparePage } from '../../../core/navigation/purchase-pages';
import { eventDetailLabels } from '../../../core/content/event-detail-labels';
import { PLATFORM_FEE_RATE } from '../../../data-access/pricing/checkout-pricing';
import { EventDetail as EventDetailModel } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { formatMoneyEsVe, formatTicketPrice } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { OrderSummary } from '../../../shared/ui/order-summary/order-summary';

@Component({
  selector: 'app-event-detail',
  providers: [SeatHoldService],
  imports: [
    EventPoster,
    SimpleAdmission,
    RelatedEvents,
    HoldStatus,
    TicketOptions,
    ZoneMap,
    EmptyState,
    ErrorState,
    LoadingState,
    OrderSummary,
    RouterLink,
  ],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetail {
  // The queue already has this view. Read it on navigation only, so inventory changes
  // in another tab cannot reset the buyer's selection or form.
  readonly initialDetail = input<EventDetailModel | null>(null);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(MockAuth);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(this.route.queryParamMap);
  protected readonly filters = computed(() => catalogFilters(this.queryParams()));
  protected readonly showingBreakdown = signal(false);
  protected readonly firstAvailable = computed(() =>
    lowestAvailable(this.eventDetail()?.ticketTypes ?? []),
  );
  protected readonly mapLink = computed(() => {
    const v = this.eventDetail()?.venue;
    return v
      ? 'https://www.google.com/maps/search/?api=1&query=' +
          encodeURIComponent([v.name, v.address, v.city, v.country].filter(Boolean).join(', '))
      : '';
  });
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = eventDetailLabels;
  protected readonly canPurchase = computed(() => this.auth.hasRole('consumer'));
  protected readonly eventDetail = signal<EventDetailModel | null>(null);
  protected readonly singleFare = computed(() => {
    const detail = this.eventDetail();
    return (
      this.canPurchase() &&
      detail?.event.slug === 'final-de-temporada' &&
      !detail.event.requiresQueue &&
      detail.ticketTypes.length === 1 &&
      !detail.ticketTypes[0].seatsPerRow
    );
  });
  protected readonly zones = computed(() => mappedTiers(this.eventDetail()));
  protected readonly feePercent = PLATFORM_FEE_RATE * 100;
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = this.pageState.notFound;
  protected readonly hold = inject(SeatHoldService);
  protected readonly selection = createTicketSelection(this.eventDetail, this.hold);
  protected readonly checkoutLink = computed(() => {
    const eventDetail = this.eventDetail();

    return eventDetail ? ['/checkout', eventDetail.event.id] : ['/events'];
  });
  protected readonly checkoutQueryParams = computed(() => ({
    ...this.filters(),
    ...this.selection.params(),
  }));
  private readonly tasks = inject(PendingTasks);
  constructor() {
    effect(() => {
      const slug = this.routeParams()?.get('eventSlug');

      if (slug) {
        untracked(() => this.tasks.run(() => this.loadEvent(slug)));
      }
    });
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected showSeats(id: string) {
    const grid = this.host.nativeElement.ownerDocument.getElementById('seats-' + id);
    grid?.focus({ preventScroll: true });
    grid?.scrollIntoView?.({ block: 'start' });
  }
  protected async updateSelection(change: TicketChange) {
    if (this.canPurchase() && (await this.selection.update(change))) this.syncSelection();
  }
  protected goToTickets(heading: HTMLElement) {
    this.showingBreakdown.set(false);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({ block: 'start' });
  }
  protected clearSelection(focusTarget: HTMLElement) {
    void this.hold.reserve({});
    this.selection.reset();
    this.syncSelection();
    this.goToTickets(focusTarget);
  }
  private syncSelection() {
    if (!this.selection.count()) this.showingBreakdown.set(false);
    else preparePage('checkout');
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: this.checkoutQueryParams(),
    });
  }
  protected closeBreakdown(event: Event) {
    if (!this.showingBreakdown()) return;
    this.showingBreakdown.set(false);
    this.host.nativeElement
      .querySelector<HTMLButtonElement>('.mobile-total')
      ?.focus({ preventScroll: true });
    event.stopPropagation();
  }
  protected toggleBreakdown() {
    this.showingBreakdown.update((open) => !open);
  }
  protected readonly ticketPrice = formatTicketPrice;
  protected readonly formatMoney = formatMoneyEsVe;

  protected retryLoad(): void {
    const slug = this.routeParams()?.get('eventSlug');

    if (slug) {
      void this.loadEvent(slug);
    }
  }

  private async loadEvent(slug: string): Promise<void> {
    const requestId = this.pageState.start();
    this.selection.reset();
    this.showingBreakdown.set(false);

    try {
      const snapshot = this.initialDetail();
      const eventDetail =
        snapshot?.event.slug === slug ? snapshot : await this.eventsRepository.getEventBySlug(slug);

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
      if (eventDetail && this.canPurchase())
        await this.selection.restore(this.route.snapshot.queryParamMap);
      this.pageState.setNotFound(requestId, !eventDetail);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.eventDetail.set(null);
        this.pageState.setError(requestId, this.labels.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
