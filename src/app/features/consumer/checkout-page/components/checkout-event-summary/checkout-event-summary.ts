import { eventCover } from '../../../../../shared/search/event-discovery';
import { EventCover } from '../../../../../shared/ui/event-cover';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EventDetail } from '../../../../../data-access/models';

@Component({
  selector: 'app-checkout-event-summary',
  imports: [EventCover],
  templateUrl: './checkout-event-summary.html',
  styleUrl: './checkout-event-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutEventSummary {
  protected readonly coverUrl = eventCover;
  readonly detail = input.required<EventDetail>();

  readonly eventDate = input.required<string>();
}
