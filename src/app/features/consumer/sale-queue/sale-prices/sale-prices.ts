import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { EventDetail } from '../../../../data-access/models';
import { availableQuantity } from '../../../../data-access/event-availability';
import { PLATFORM_FEE_RATE } from '../../../../data-access/pricing/checkout-pricing';
import { formatTicketPrice } from '../../../../shared/formatting/formatters';
import { SalePass } from '../../../../shared/ui/sale-pass/sale-pass';
import { mappedTiers } from '../../../../shared/ui/zone-map/mapped-tiers';

@Component({
  imports: [SalePass],
  selector: 'app-sale-prices',
  templateUrl: './sale-prices.html',
  styleUrl: './sale-prices.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalePrices {
  readonly detail = input.required<EventDetail>();
  readonly inspect = output<string>();
  readonly fees = output<void>();
  protected readonly zones = computed(() => mappedTiers(this.detail()));
  protected readonly fee = PLATFORM_FEE_RATE * 100;
  protected readonly price = formatTicketPrice;
  protected readonly available = availableQuantity;
}
