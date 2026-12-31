import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatMoneyEsVe } from '../../../../shared/formatting/formatters';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import { OrganizerOrder } from '../../../../data-access/repositories/organizer-repository';
import { StatusBadge } from '../../../../shared/ui/status-badge/status-badge';

type OrganizerOrdersLabels = typeof organizerLabels.organizerOrders;

@Component({
  selector: 'app-organizer-order-list-item',
  imports: [RouterLink, StatusBadge],
  styleUrl: './organizer-order-list-item.scss',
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
  readonly resolvePayment = output<string>();

  protected readonly formatMoney = formatMoneyEsVe;
  protected readonly manualReviewStatus = 'manual_review';
}
