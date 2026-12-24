import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { appLabels } from '../../../../core/content/app-labels';
import {
  availableQuantity,
  type TicketDraft,
  validPrice,
} from '../../../../data-access/event-rules';
import { formatMoneyEsVe } from '../../../../shared/formatting/formatters';

@Component({
  selector: 'app-tier-prices',
  templateUrl: './tier-prices.html',
  styleUrl: './tier-prices.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TierPrices {
  readonly types = input.required<TicketDraft[]>();
  readonly detailed = input(false);
  protected readonly statusLabels = appLabels.shared.statusBadge.ticketType;
  protected readonly priceValid = validPrice;
  protected readonly money = formatMoneyEsVe;
  protected readonly available = availableQuantity;
}
