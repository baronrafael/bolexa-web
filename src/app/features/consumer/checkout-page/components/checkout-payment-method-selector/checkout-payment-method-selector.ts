import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLabels } from '../../../../../core/content/app-labels';
import type { PaymentMethod } from '../../../../../data-access/models';
import { PaymentChoices } from '../../../payment-choices/payment-choices';

type CheckoutLabels = typeof appLabels.checkout;

@Component({
  selector: 'app-checkout-payment-method-selector',
  imports: [PaymentChoices, RouterLink],
  templateUrl: './checkout-payment-method-selector.html',
  styleUrl: './checkout-payment-method-selector.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutPaymentMethodSelector {
  readonly labels = input.required<CheckoutLabels>();
  readonly paymentMethod = input.required<PaymentMethod>();
  readonly paymentReference = input.required<string>();
  readonly declined = input<string | null>(null);
  readonly referenceInUse = input(false);
  readonly paymentReferenceError = input<string | null>(null);

  readonly paymentMethodChange = output<PaymentMethod>();
  readonly paymentReferenceChange = output<string>();

  readonly requiresReference = input.required<boolean>();
  protected readonly selectedPaymentDescription = computed(
    () => this.labels().methodDescriptions[this.paymentMethod()],
  );
  protected readonly canClear = computed(
    () => !this.referenceInUse() && !!this.paymentReference().trim(),
  );

  protected toggleReference(input: HTMLInputElement) {
    if (this.canClear()) {
      this.paymentReferenceChange.emit('');
      input.focus();
      return;
    }
    this.paymentReferenceChange.emit('DEMO-' + crypto.randomUUID().slice(0, 8).toUpperCase());
  }

  protected updatePaymentReference(event: Event): void {
    this.paymentReferenceChange.emit((event.target as HTMLInputElement).value);
  }
}
