import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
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
import { CheckoutProgress } from '../../checkout-progress/checkout-progress';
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
  reserve: 'Reserva local de butacas',
  expired: 'La reserva de butacas venció',
  replace: '¿Cambiar las butacas?',
};

@Component({
  selector: 'app-zone-selection',
  imports: [
    CheckoutProgress,
    RouterLink,
    OrderSummary,
    SaleGuide,
    ZoneBanner,
    ZonePlan,
    ZoneRows,
    ZoneTotal,
  ],
  providers: [SeatHoldService],
  templateUrl: './zone-selection.html',
  styleUrls: [
    './zone-selection.scss',
    './zone-header.scss',
    './zone-dialog.scss',
    './zone-theatre.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneSelection implements OnInit {
  readonly detail = input.required<EventDetail>();
  readonly filters = input.required<Params>();
  readonly time = input('');
  readonly urgent = input(false);
  readonly online = input(true);
  readonly processing = input(false);
  readonly seated = input(false);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly hold = inject(SeatHoldService);
  protected readonly selection = createTicketSelection(this.detail, this.hold);
  readonly numbered = computed(() => this.selection.options().find((o) => o.type.seatsPerRow)!);
  readonly held = computed(() => this.hold.blocked()[this.numbered().type.id] ?? []);
  protected readonly reservation = computed(() => this.seated() && this.hold.remaining() > 0);
  protected readonly ending = computed(
    () => this.urgent() || (this.reservation() && this.hold.remaining() <= 60),
  );
  protected readonly caption = computed(() => {
    if (!this.seated()) return '';
    const { seats = [], type } = this.numbered();
    const other = this.zones()[0];
    const width = type.seatsPerRow!;
    const codes =
      seats.slice(0, width).join(', ') +
      (seats.length > width ? ' y ' + (seats.length - width) + ' más' : '');
    return (
      [
        codes && type.name + ' · ' + codes,
        other?.quantity && other.type.name + ' × ' + other.quantity,
      ]
        .filter(Boolean)
        .join(' · ') || 'Precios con el ' + this.fee + ' % de servicio incluido'
    );
  });
  protected readonly replacement = signal<string[]>([]);
  protected readonly busy = signal(false);
  private changes = Promise.resolve();
  protected readonly blocked = computed(() => !this.online() || this.processing());
  protected readonly params = computed(() => ({ ...this.filters(), ...this.selection.params() }));
  protected readonly zones = computed(() => {
    if (this.seated()) return this.selection.options().filter((o) => !o.type.seatsPerRow);
    const order = this.detail().event.zoneOrder!;
    return this.selection
      .options()
      .slice()
      .sort((a, b) => order.indexOf(a.type.id) - order.indexOf(b.type.id));
  });
  protected readonly changed = computed(() =>
    this.selection.options().some((z) => z.quantity > availableQuantity(z.type)),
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
      if (
        this.seated() &&
        !this.blocked() &&
        !this.busy() &&
        !this.hold.notice() &&
        this.hold.expired() &&
        this.numbered().quantity
      ) {
        this.panel.set('expired');
        this.setSeats([]);
      }
    });
    afterRenderEffect(() => {
      const panel = this.panel();
      const dialog = this.dialog().nativeElement;
      if (this.blocked() || !panel) {
        // A native close event may run after the next request to open the sheet.
        // Reset on cancellation or loss of access, never on that delayed event.
        if (panel) this.panel.set(null);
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
  toggleSeat(code: string) {
    this.queueSeats((current) =>
      current.includes(code) ? current.filter((c) => c !== code) : [...current, code].sort(),
    );
  }

  suggest(codes: string[]) {
    if (this.busy()) return;
    if (!this.numbered().quantity) return this.setSeats(codes);
    this.replacement.set(codes);
    this.panel.set('replace');
  }

  protected setSeats(codes: string[]) {
    this.queueSeats(() => codes);
  }

  // Compute each change against the last accepted hold, even on rapid taps.
  private queueSeats(next: (codes: string[]) => string[]) {
    this.busy.set(true);
    const pending = this.changes
      .then(async () => {
        if (this.destroyRef.destroyed) return;
        const { type, seats } = this.numbered();
        await this.adjust({ id: type.id, value: next(seats ?? []) });
      })
      .catch(() => this.hold.notice.set('No se pudo reservar. Vuelve a intentarlo.'))
      .finally(() => {
        if (this.changes === pending) this.busy.set(false);
      });
    this.changes = pending;
  }
  protected async adjust(change: TicketChange) {
    if (this.blocked() || !(await this.selection.update(change))) return;
    if (this.selection.count()) preparePage('checkout');
    this.syncSelection();
  }
  protected async clearSelection() {
    if (this.blocked() || this.busy()) return;
    this.panel.set(null);
    if (this.seated() && this.numbered().quantity) {
      this.busy.set(true);
      try {
        if (!(await this.hold.reserve({}))) return;
      } catch {
        this.hold.notice.set('No se pudieron liberar las butacas. Vuelve a intentarlo.');
        return;
      } finally {
        this.busy.set(false);
      }
    }
    this.hold.notice.set('');
    this.selection.reset();
    this.syncSelection();
  }
  private syncSelection() {
    if (this.destroyRef.destroyed) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: this.params(),
    });
  }
}
