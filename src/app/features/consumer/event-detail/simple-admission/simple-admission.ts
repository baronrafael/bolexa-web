import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { type Params, RouterLink } from '@angular/router';
import { eventDetailLabels } from '../../../../core/content/event-detail-labels';
import { availableQuantity } from '../../../../data-access/event-availability';
import type { EventDetail } from '../../../../data-access/models';
import {
  calculateOrderTotals,
  type CheckoutTotals,
  PLATFORM_FEE_RATE,
} from '../../../../data-access/pricing/checkout-pricing';
import { formatDateEsVe, formatMoneyEsVe } from '../../../../shared/formatting/formatters';
import { calendarUrl, directionsUrl } from '../../event-plan';
import { EventPoster } from '../../event-poster/event-poster';
import { TicketOptions } from '../../ticket-options/ticket-options';
import type { TicketChange, TicketOption } from '../../ticket-selection';

@Component({
  imports: [EventPoster, TicketOptions, RouterLink],
  selector: 'app-simple-admission',
  styleUrls: ['./simple-admission.scss', './receipt.scss'],
  templateUrl: './simple-admission.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimpleAdmission {
  readonly detail = input.required<EventDetail>();
  readonly filters = input.required<Params>();
  readonly options = input.required<TicketOption[]>();
  readonly totals = input.required<CheckoutTotals>();
  readonly checkoutQuery = input.required<Params>();
  readonly selectionChange = output<TicketChange>();

  protected readonly labels = eventDetailLabels;
  protected readonly expanded = signal(false);
  protected readonly count = computed(() => this.options()[0].quantity);
  protected readonly available = computed(() => availableQuantity(this.options()[0].type));
  protected readonly feeRate = PLATFORM_FEE_RATE * 100;
  protected readonly money = formatMoneyEsVe;
  // Before the first choice, quote one ticket without changing the order.
  protected readonly quote = computed(() => {
    if (this.count()) return this.totals();
    const { price: unitPrice, currency } = this.options()[0].type;
    return calculateOrderTotals([{ unitPrice, currency, quantity: 1 }]);
  });
  protected readonly calendar = computed(() => calendarUrl(this.detail()));
  protected readonly directions = computed(() => directionsUrl(this.detail().venue));
  protected readonly date = computed(() => {
    const start = this.detail().event.startsAt;
    return (
      formatDateEsVe(start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) +
      ' · ' +
      formatDateEsVe(start, { hour: 'numeric', minute: '2-digit' })
    );
  });
  private readonly injector = inject(Injector);
  private readonly action = viewChild<ElementRef<HTMLElement>>('action');
  protected change(change: TicketChange) {
    if ('value' in change || (change.delta < 0 && this.count() === 1)) this.expanded.set(false);
    this.selectionChange.emit(change);
  }
  protected setQuantity(quantity: 0 | 1) {
    this.change({ id: this.options()[0].type.id, value: quantity });
    afterNextRender(() => this.action()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }
  protected close(event: Event, toggle: HTMLButtonElement) {
    if (!this.expanded()) return;
    this.expanded.set(false);
    toggle.focus({ preventScroll: true });
    event.stopPropagation();
  }
}
