import { EventCover } from '../../../shared/ui/event-cover';
import { similarEvents } from '../home/collections';
import { mappedTiers, ZoneMap } from '../../../shared/ui/zone-map/zone-map';
import { FavoriteButton } from '../../../shared/ui/favorite-button/favorite-button';
import { SeatHoldService } from '../seat-hold';
import { HoldStatus } from '../hold-status';
import { SeatGrid } from '../../../shared/ui/seat-grid/seat-grid';
import { seatLabel } from '../../../data-access/seating';
import { Seats, seatsFromUrl, selectionFromUrl, catalogFilters } from '../ticket-selection';
import { eventCover, lowestAvailable } from '../../../shared/search/event-discovery';
import {
  ElementRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  resource,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import {
  PLATFORM_FEE_RATE,
  calculateOrderTotals,
} from '../../../data-access/pricing/checkout-pricing';
import { EventCategory, EventDetail as EventDetailModel } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import {
  EventCard,
  EmptyState,
  LoadingState,
  OrderSummary,
  OrderSummaryItem,
  TicketTypeSelector,
} from '../../../shared/ui';

@Component({
  selector: 'app-event-detail',
  providers: [SeatHoldService],
  imports: [
    EventCover,
    EventCard,
    HoldStatus,
    SeatGrid,
    ZoneMap,
    FavoriteButton,
    EmptyState,
    LoadingState,
    OrderSummary,
    RouterLink,
    TicketTypeSelector,
  ],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(MockAuth);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(this.route.queryParamMap);
  protected readonly fromFavorites = computed(
    () => this.canPurchase() && this.queryParams()?.get('from') === 'favorites',
  );
  protected readonly filters = computed(() => catalogFilters(this.queryParams()));
  protected readonly showingBreakdown = signal(false);
  protected readonly firstAvailable = computed(() =>
    lowestAvailable(this.eventDetail()?.ticketTypes ?? []),
  );
  protected readonly currency = computed(
    () => this.eventDetail()?.ticketTypes[0]?.currency ?? 'USD',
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

  protected readonly labels = appLabels;
  protected readonly canPurchase = computed(() => this.auth.hasRole('consumer'));
  protected readonly eventDetail = signal<EventDetailModel | null>(null);
  private readonly catalog = resource({ loader: () => this.eventsRepository.listEvents() });
  protected readonly related = computed(() => {
    const event = this.eventDetail();
    return event && this.catalog.hasValue() ? similarEvents(event, this.catalog.value()) : [];
  });
  protected readonly zones = computed(() => mappedTiers(this.eventDetail()));
  protected readonly feePercent = PLATFORM_FEE_RATE * 100;
  protected readonly cover = computed(() =>
    eventCover(this.eventDetail()?.event.coverImageUrl, 1600),
  );
  protected readonly loading = this.pageState.loading;
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly notFound = this.pageState.notFound;
  protected readonly hold = inject(SeatHoldService);
  protected readonly seats = signal<Seats>({});
  protected selectSeats(id: string, codes: string[]) {
    const next = { ...this.seats(), [id]: codes };
    if (!this.hold.reserve(next)) return;
    this.seats.set(next);
    this.updateQuantity(id, codes.length);
  }
  protected readonly quantities = signal<Record<string, number>>({});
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
  protected readonly totals = computed(() => calculateOrderTotals(this.selectedItems()));
  protected readonly total = computed(() => this.totals().total);
  protected readonly fees = computed(() => this.totals().fees);
  protected readonly selectedCount = computed(() =>
    this.selectedItems().reduce((total, item) => total + item.quantity, 0),
  );
  protected readonly checkoutLink = computed(() => {
    const eventDetail = this.eventDetail();

    return eventDetail ? ['/checkout', eventDetail.event.id] : ['/events'];
  });
  protected readonly checkoutQueryParams = computed<Params>(() => {
    const eventDetail = this.eventDetail();

    if (!eventDetail) {
      return {};
    }

    return eventDetail.ticketTypes.reduce<Params>(
      (params, ticketType) => {
        const available = Math.max(ticketType.quantityTotal - ticketType.quantitySold, 0);
        const quantity = Math.min(this.quantities()[ticketType.id] ?? 0, available);

        if (ticketType.status === 'active' && quantity > 0) {
          params[ticketType.id] = ticketType.seatsPerRow
            ? this.seats()[ticketType.id]?.join(',')
            : quantity;
        }

        return params;
      },
      { ...this.filters() },
    );
  });
  protected readonly eventDate = computed(() => {
    const eventDetail = this.eventDetail();

    return eventDetail
      ? formatDateEsVe(eventDetail.event.startsAt, {
          weekday: 'short',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '';
  });
  protected readonly eventTime = computed(() => {
    const startsAt = this.eventDetail()?.event.startsAt;
    return startsAt ? formatDateEsVe(startsAt, { hour: 'numeric', minute: '2-digit' }) : '';
  });
  protected readonly categoryLabel = computed(() => {
    const category = this.eventDetail()?.event.category;

    return category ? appLabels.shared.eventCard.categories[category as EventCategory] : '';
  });

  constructor() {
    effect(() => {
      const slug = this.routeParams()?.get('eventSlug');

      if (slug) {
        void this.loadEvent(slug);
      }
    });
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected chooseZone(id: string) {
    const grid = this.host.nativeElement.ownerDocument.getElementById('seats-' + id);
    if (grid) {
      grid.focus({ preventScroll: true });
      grid.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (!this.eventDetail()?.ticketTypes.find((t) => t.id === id)?.seatsPerRow)
      this.updateQuantity(id, this.quantityFor(id) + 1);
  }
  protected updateQuantity(ticketTypeId: string, quantity: number): void {
    const type = this.eventDetail()?.ticketTypes.find((t) => t.id === ticketTypeId);
    if (
      !this.canPurchase() ||
      !type ||
      type.status !== 'active' ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > type.quantityTotal - type.quantitySold
    )
      return;
    this.quantities.update((currentQuantities) => ({
      ...currentQuantities,
      [ticketTypeId]: quantity,
    }));
    this.syncSelection();
  }
  protected goToTickets(heading: HTMLElement) {
    this.showingBreakdown.set(false);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({ block: 'start' });
  }
  protected clearSelection(focusTarget: HTMLElement) {
    this.hold.reserve({});
    this.seats.set({});
    this.quantities.set({});
    this.syncSelection();
    this.goToTickets(focusTarget);
  }
  private syncSelection() {
    if (!this.selectedCount()) this.showingBreakdown.set(false);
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
  protected quantityFor(ticketTypeId: string): number {
    return this.quantities()[ticketTypeId] ?? 0;
  }

  protected formatMoney(value: number, currency: string): string {
    return formatMoneyEsVe(value, currency, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  protected retryLoad(): void {
    const slug = this.routeParams()?.get('eventSlug');

    if (slug) {
      void this.loadEvent(slug);
    }
  }

  private async loadEvent(slug: string): Promise<void> {
    const requestId = this.pageState.start();
    this.seats.set({});
    this.quantities.set({});
    this.showingBreakdown.set(false);

    try {
      const eventDetail = await this.eventsRepository.getEventBySlug(slug);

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
      if (eventDetail && this.canPurchase()) {
        this.seats.set(
          this.hold.open(
            eventDetail.event.id,
            seatsFromUrl(eventDetail.ticketTypes, this.route.snapshot.queryParamMap),
          ),
        );
        this.quantities.set(
          selectionFromUrl(
            eventDetail.ticketTypes,
            this.route.snapshot.queryParamMap,
            this.seats(),
          ),
        );
      }
      this.eventDetail.set(eventDetail);
      this.pageState.setNotFound(requestId, !eventDetail);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.eventDetail.set(null);
        this.pageState.setError(requestId, this.labels.eventDetail.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId);
    }
  }
}
