import { PLATFORM_FEE_RATE } from '../../../data-access/pricing/checkout-pricing';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  numberAttribute,
} from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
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
  styleUrl: './order-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderSummary {
  readonly items = input<OrderSummaryItem[]>([]);
  readonly fees = input(0, { transform: numberAttribute });
  readonly currency = input<Currency>('USD');

  readonly compact = input(false);
  protected readonly rate = PLATFORM_FEE_RATE * 100;
  protected readonly labels = appLabels.shared.orderSummary;
  protected readonly subtotal = computed(() =>
    this.items().reduce((total, item) => total + item.quantity * item.unitPrice, 0),
  );
  protected readonly total = computed(() => this.subtotal() + this.fees());

  protected formatMoney(
    value: number,
    currency = this.items()[0]?.currency ?? this.currency(),
  ): string {
    return formatMoneyEsVe(value, currency);
  }
}
