import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { appLabels } from '../../../../../core/content/app-labels';

type CheckoutLabels = typeof appLabels.checkout;

@Component({
  selector: 'app-checkout-actions',
  imports: [],
  templateUrl: './checkout-actions.html',
  styleUrl: './checkout-actions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutActions {
  readonly step = input.required<keyof CheckoutLabels['steps']>();
  readonly labels = input.required<CheckoutLabels>();
  readonly selectedCount = input.required<number>();
  readonly expired = input(false);
  readonly processing = input.required<boolean>();

  readonly amount = input.required<string>();

  protected readonly domain = appLabels.brand.demoDomain;
  protected readonly isDisabled = computed(
    () => this.expired() || this.selectedCount() === 0 || this.processing(),
  );
}
