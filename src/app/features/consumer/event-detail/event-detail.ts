import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { EventCover } from '../../../shared/ui/event-cover';
import { similarEvents } from '../home/collections';
import { mappedTiers, ZoneMap } from '../../../shared/ui/zone-map/zone-map';
import { FavoriteButton } from '../../../shared/ui/favorite-button/favorite-button';
import { SeatHoldService } from '../seat-hold';
import { HoldStatus } from '../hold-status';
import { TicketOptions } from '../ticket-options/ticket-options';
import {
  catalogFilters,
  createTicketSelection,
  ticketCurrencyError,
  type TicketChange,
} from '../ticket-selection';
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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { PLATFORM_FEE_RATE } from '../../../data-access/pricing/checkout-pricing';
import { EventDetail as EventDetailModel } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EventCard, EmptyState, LoadingState, OrderSummary } from '../../../shared/ui';

@Component({
  selector: 'app-event-detail',
  providers: [SeatHoldService],
  imports: [
    EventCover,
    EventCard,
    HoldStatus,
    TicketOptions,
    ZoneMap,
    FavoriteButton,
    EmptyState,
    LoadingState,
    OrderSummary,
    RouterLink,
  ],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(MockAuth);
  protected readonly favorites = inject(FavoritesRepository);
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
  protected readonly selection = createTicketSelection(this.eventDetail, this.hold);
  protected readonly checkoutLink = computed(() => {
    const eventDetail = this.eventDetail();

    return eventDetail ? ['/checkout', eventDetail.event.id] : ['/events'];
  });
  protected readonly checkoutQueryParams = computed(() => ({
    ...this.filters(),
    ...this.selection.params(),
  }));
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

    return category ? appLabels.shared.eventCard.categories[category] : '';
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
    this.updateSelection({ id, value: (this.selection.quantities()[id] ?? 0) + 1 });
  }
  protected updateSelection(change: TicketChange) {
    if (this.canPurchase() && this.selection.update(change)) this.syncSelection();
  }
  protected goToTickets(heading: HTMLElement) {
    this.showingBreakdown.set(false);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({ block: 'start' });
  }
  protected clearSelection(focusTarget: HTMLElement) {
    this.hold.reserve({});
    this.selection.reset();
    this.syncSelection();
    this.goToTickets(focusTarget);
  }
  private syncSelection() {
    if (!this.selection.count()) this.showingBreakdown.set(false);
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
      const eventDetail = await this.eventsRepository.getEventBySlug(slug);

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
        this.selection.restore(this.route.snapshot.queryParamMap);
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
