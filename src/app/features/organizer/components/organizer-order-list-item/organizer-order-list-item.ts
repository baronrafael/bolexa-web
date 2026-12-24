import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import { OrganizerOrder } from '../../../../data-access/repositories/organizer-repository';
import { StatusBadge } from '../../../../shared/ui/status-badge/status-badge';

type OrganizerOrdersLabels = typeof organizerLabels.organizerOrders;

@Component({
  selector: 'app-organizer-order-list-item',
  imports: [StatusBadge],
  templateUrl: './organizer-order-list-item.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerOrderListItem {
  readonly entry = input.required<OrganizerOrder>();
  readonly labels = input.required<OrganizerOrdersLabels>();
  readonly paymentMethodLabel = input.required<string>();
  readonly ticketCount = input.required<number>();
  readonly itemCount = input.required<number>();
  readonly formattedTotal = input.required<string>();
  readonly formattedDate = input.required<string>();
  readonly reviewing = input(false);
  readonly approve = output<string>();
  readonly reject = output<string>();

  protected readonly manualReviewStatus = 'manual_review';
}
