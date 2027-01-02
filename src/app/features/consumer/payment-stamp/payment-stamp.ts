import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SalePass } from '../../../shared/ui/sale-pass/sale-pass';

export type PaymentState = 'manual_review' | 'pending' | 'failed' | 'interrupted' | 'expired';

@Component({
  selector: 'app-payment-stamp',
  imports: [SalePass],
  templateUrl: './payment-stamp.html',
  styleUrl: './payment-stamp.scss',
  host: { 'aria-hidden': 'true', '[attr.data-state]': 'state()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentStamp {
  readonly state = input.required<PaymentState | 'paid'>();
}
