import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { appLabels } from '../../../../../core/content/app-labels';
import { PaymentMethod } from '../../../../../data-access/models';

export type PaymentOption = Exclude<PaymentMethod, 'card'> | 'card';
type CheckoutLabels = typeof appLabels.checkout;

@Component({
  selector: 'app-checkout-payment-method-selector',
  imports: [],
  templateUrl: './checkout-payment-method-selector.html',
  styleUrl: './checkout-payment-method-selector.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutPaymentMethodSelector {
  readonly labels = input.required<CheckoutLabels>();
  readonly paymentOptions = input.required<PaymentOption[]>();
  readonly paymentMethod = input.required<PaymentOption>();
  readonly paymentReference = input.required<string>();
  readonly paymentReferenceError = input<string | null>(null);

  readonly paymentMethodChange = output<PaymentOption>();
  readonly paymentReferenceChange = output<string>();

  readonly requiresReference = input.required<boolean>();
  protected readonly selectedPaymentDescription = computed(
    () => this.labels().methodDescriptions[this.paymentMethod()],
  );
  protected updatePaymentReference(event: Event): void {
    this.paymentReferenceChange.emit((event.target as HTMLInputElement).value);
  }
}
