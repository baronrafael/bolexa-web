import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
  type OnInit,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink, type Params } from '@angular/router';
import { preparePage } from '../../../../core/navigation/purchase-pages';
import { availableQuantity } from '../../../../data-access/event-availability';
import type { EventDetail } from '../../../../data-access/models';
import { PLATFORM_FEE_RATE } from '../../../../data-access/pricing/checkout-pricing';
import {
  formatDateEsVe,
  formatMoneyEsVe,
  formatTicketPrice,
} from '../../../../shared/formatting/formatters';
import { OrderSummary } from '../../../../shared/ui/order-summary/order-summary';
import { calendarUrl, directionsUrl, venueLocation } from '../../event-plan';
import { SeatHoldService } from '../../seat-hold';
import { createTicketSelection, type TicketChange } from '../../ticket-selection';
import { SaleGuide } from '../sale-guide/sale-guide';
import { ZoneBanner } from './zone-banner/zone-banner';
import { ZonePlan } from './zone-plan/zone-plan';
import { ZoneRows } from './zone-rows/zone-rows';
import { ZoneTotal } from './zone-total/zone-total';

const panels = {
  event: 'Información del evento',
  fees: 'Precio por entrada',
  map: 'Plano de zonas',
  summary: 'Tu selección',
  time: 'Tiempo de compra',
};

@Component({
  selector: 'app-zone-selection',
  imports: [RouterLink, OrderSummary, SaleGuide, ZoneBanner, ZonePlan, ZoneRows, ZoneTotal],
  providers: [SeatHoldService],
  templateUrl: './zone-selection.html',
  styleUrls: ['./zone-selection.scss', './zone-header.scss', './zone-dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneSelection implements OnInit {
  readonly detail = input.required<EventDetail>();
  readonly filters = input.required<Params>();
  readonly time = input.required<string>();
  readonly urgent = input.required<boolean>();
  readonly online = input.required<boolean>();
  readonly processing = input.required<boolean>();

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly selection = createTicketSelection(this.detail, inject(SeatHoldService));
  protected readonly blocked = computed(() => !this.online() || this.processing());
  protected readonly params = computed(() => ({ ...this.filters(), ...this.selection.params() }));
  protected readonly zones = computed(() => {
    const order = this.detail().event.zoneOrder!;
    return this.selection
      .options()
      .slice()
      .sort((a, b) => order.indexOf(a.type.id) - order.indexOf(b.type.id));
  });
  protected readonly changed = computed(() =>
    this.zones().some((z) => z.quantity > availableQuantity(z.type)),
  );
  protected readonly amount = computed(() => {
    const { total, currency } = this.selection.totals();
    return formatMoneyEsVe(total, currency);
  });
  protected readonly fee = PLATFORM_FEE_RATE * 100;
  protected readonly price = formatTicketPrice;
  protected readonly available = availableQuantity;
  protected readonly active = signal('');
  protected readonly preview = signal('');
  protected readonly previewZone = computed(
    () => this.zones().find((z) => z.type.id === this.preview())?.type,
  );
  protected readonly panels = panels;
  protected readonly panel = signal<keyof typeof panels | null>(null);
  protected readonly date = computed(() =>
    formatDateEsVe(this.detail().event.startsAt, { dateStyle: 'full', timeStyle: 'short' }),
  );
  protected readonly location = computed(() => venueLocation(this.detail().venue));
  protected readonly directions = computed(() => directionsUrl(this.detail().venue));
  protected readonly calendar = computed(() => calendarUrl(this.detail()));

  constructor() {
    afterRenderEffect(() => {
      const panel = this.panel();
      const dialog = this.dialog().nativeElement;
      if (this.blocked() || !panel) {
        if (dialog.open) dialog.close();
        return;
      }
      if (!dialog.open) {
        dialog.showModal();
        dialog.scrollTop = 0;
        this.heading().nativeElement.focus({ preventScroll: true });
      }
    });
    afterRenderEffect(() => {
      const id = this.active();
      if (!id) return;
      const root = this.host.nativeElement;
      const row = root.ownerDocument.getElementById('row-' + id);
      const bar = root.querySelector('app-zone-total');
      if (!row || !bar) return;
      const top = root.querySelector('.mast')!.getBoundingClientRect().bottom + 8;
      const bottom =
        (getComputedStyle(bar).position === 'fixed'
          ? bar.getBoundingClientRect().top
          : innerHeight) - 8;
      const rows = row.parentElement!.getBoundingClientRect();
      const target = rows.height < bottom - top ? rows : row.getBoundingClientRect();
      if (target.bottom > bottom) window.scrollBy(0, target.bottom - bottom);
      else if (target.top < top) window.scrollBy(0, target.top - top);
    });
  }

  ngOnInit() {
    void this.selection.restore(this.route.snapshot.queryParamMap);
  }
  protected inspect(id: string) {
    this.active.update((current) => (current === id ? '' : id));
  }
  protected openMap() {
    this.preview.set(this.active());
    this.panel.set('map');
  }
  protected showZone() {
    this.panel.set(null);
    this.active.set(this.preview());
  }
  protected async adjust(change: TicketChange) {
    if (this.blocked() || !(await this.selection.update(change))) return;
    if (this.selection.count()) preparePage('checkout');
    this.syncSelection();
  }
  protected clearSelection() {
    if (this.blocked()) return;
    this.panel.set(null);
    this.selection.reset();
    this.syncSelection();
  }
  private syncSelection() {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: this.params(),
    });
  }
}
