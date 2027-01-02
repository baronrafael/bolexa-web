import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import { TextField } from '../../../shared/form-fields/text-field';
import type { BuyerContact, BuyerContactErrors } from '../buyer-details';

@Component({
  selector: 'app-buyer-contact-fields',
  imports: [TextField],
  templateUrl: './buyer-contact-fields.html',
  styleUrl: './buyer-contact-fields.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuyerContactFields {
  readonly checkout = input(false);
  readonly showHeading = input(true);
  readonly contact = input.required<BuyerContact>();
  readonly errors = input<BuyerContactErrors | null>(null);
  readonly edited = output<Partial<BuyerContact>>();

  protected readonly labels = appLabels.checkout;
  protected readonly fields = [
    { key: 'name', type: 'text', autocomplete: 'name', required: true },
    { key: 'email', type: 'email', autocomplete: 'email', required: true },
    { key: 'phone', type: 'tel', autocomplete: 'tel', required: false },
  ] as const;

  protected update(key: keyof BuyerContact, value: string) {
    this.edited.emit({ [key]: value });
  }
}
