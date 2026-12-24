import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import {
  type CheckoutTotals,
  platformFeePercent,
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
  styleUrl: './order-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderSummary {
  readonly items = input.required<OrderSummaryItem[]>();
  readonly totals = input.required<CheckoutTotals>();
  readonly compact = input(false);
  protected readonly rate = computed(() => platformFeePercent(this.totals()));
  protected readonly labels = appLabels.shared.orderSummary;

  protected formatMoney(value: number, currency = this.totals().currency): string {
    return formatMoneyEsVe(value, currency);
  }
}
