import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import type { PaymentMethod } from '../../../data-access/models';
import { paymentOptions } from '../buyer-details';

@Component({
  selector: 'app-payment-choices',
  templateUrl: './payment-choices.html',
  styleUrl: './payment-choices.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentChoices {
  readonly selected = input.required<PaymentMethod>();
  readonly chosen = output<PaymentMethod>();
  protected readonly methods = paymentOptions;
  protected readonly labels = appLabels.checkout.paymentMethods;
  protected readonly icons: Record<PaymentMethod, string> = {
    pago_movil: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM10 5h4m-3 14h2',
    zelle: 'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
    binance: 'M15 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM9 8v4m4 2v2m4-8a6 6 0 1 1-8 10',
    bank_transfer: 'M2 9l10-6 10 6H2Zm3 3v5m5-5v5m4-5v5m5-5v5M2 20h20',
    manual: 'M8 4H5v17h14V4h-3M8 2h8v5H8zM9 14l2 2 4-5',
    card: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM2 9h20M6 15h4',
  };
}
