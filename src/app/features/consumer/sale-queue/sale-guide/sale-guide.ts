import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import type { EventDetail } from '../../../../data-access/models';
import { publicOrigin } from '../../../../core/content/public-metadata';
import {
  calculateOrderTotals,
  PLATFORM_FEE_RATE,
} from '../../../../data-access/pricing/checkout-pricing';
import { availableQuantity } from '../../../../data-access/event-availability';
import { formatMoneyEsVe, formatTicketPrice } from '../../../../shared/formatting/formatters';
import { mappedTiers } from '../../../../shared/ui/zone-map/mapped-tiers';

export type SaleInfo = 'zones' | 'fees' | 'rules' | 'share';

@Component({
  selector: 'app-sale-guide',
  templateUrl: './sale-guide.html',
  styleUrl: './sale-guide.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaleGuide {
  readonly view = input.required<SaleInfo>();
  readonly detail = input.required<EventDetail>();
  readonly initialZone = input.required<string>();
  readonly done = output<void>();
  protected readonly url = computed(
    () => publicOrigin + '/events/' + encodeURIComponent(this.detail().event.slug),
  );
  protected readonly feedback = signal('');
  protected readonly price = formatTicketPrice;
  protected readonly available = availableQuantity;
  protected readonly zones = computed(() => mappedTiers(this.detail()));
  protected readonly zone = linkedSignal(() => this.initialZone());
  protected readonly selected = computed(
    () => this.zones().find((t) => t.id === this.zone()) ?? this.zones().at(-1),
  );
  protected readonly percent = PLATFORM_FEE_RATE * 100;
  protected readonly prices = computed(() =>
    this.detail().ticketTypes.map((type) => {
      const totals = calculateOrderTotals([
        { unitPrice: type.price, currency: type.currency, quantity: 1 },
      ]);
      return {
        type,
        base: formatMoneyEsVe(totals.subtotal, totals.currency),
        fee: formatMoneyEsVe(totals.fees, totals.currency),
      };
    }),
  );

  protected async copy(field: HTMLInputElement) {
    try {
      await navigator.clipboard.writeText(this.url());
      this.feedback.set('Enlace copiado.');
    } catch {
      field.focus();
      field.select();
      this.feedback.set('Seleccionamos el enlace para que puedas copiarlo.');
    }
  }
}
