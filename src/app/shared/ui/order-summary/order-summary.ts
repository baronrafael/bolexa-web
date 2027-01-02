import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import {
  type CheckoutTotals,
  platformFeePercent,
  priceWithService,
} from '../../../data-access/pricing/checkout-pricing';
import { Currency } from '../../../data-access/models';
import { formatMoneyEsVe } from '../../formatting/formatters';

export interface OrderSummaryItem {
  label: string;
  quantity: number;
  unitPrice: number;
  currency: Currency;
}

@Component({
  selector: 'app-order-summary',
  imports: [],
  templateUrl: './order-summary.html',
  styleUrls: ['./order-summary.scss', './checkout.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderSummary {
  readonly items = input.required<OrderSummaryItem[]>();
  readonly totals = input.required<CheckoutTotals>();
  readonly checkout = input(false);
  readonly payment = input<string | null>(null);
  protected readonly expanded = signal(false);
  readonly compact = input(false);
  protected readonly rate = computed(() => platformFeePercent(this.totals()));
  // Receipts keep their original fee. Rounding once on the order can also
  // produce a different total than adding up the advertised unit prices.
  protected readonly inclusivePrices = computed(() => {
    if (this.rate() === null) return null;
    const items = this.items();
    const prices = items.map((item) => priceWithService(item.unitPrice));
    const cents = prices.reduce(
      (sum, price, i) => sum + Math.round(price * 100) * items[i].quantity,
      0,
    );
    return cents === Math.round(this.totals().total * 100) ? prices : null;
  });
  protected readonly labels = appLabels.shared.orderSummary;

  protected formatMoney(value: number, currency = this.totals().currency): string {
    return formatMoneyEsVe(value, currency);
  }
}
