import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EventDetail } from '../../../../../data-access/models';

@Component({
  selector: 'app-checkout-event-summary',
  imports: [],
  templateUrl: './checkout-event-summary.html',
  styleUrl: './checkout-event-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutEventSummary {
  readonly detail = input.required<EventDetail>();

  readonly eventDate = input.required<string>();
}
