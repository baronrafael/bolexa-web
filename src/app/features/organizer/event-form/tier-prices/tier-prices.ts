import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import { availableQuantity } from '../../../../data-access/event-availability';
import { type TicketDraft, validPrice } from '../../../../data-access/event-rules';
import { formatMoneyEsVe, formatTicketPrice } from '../../../../shared/formatting/formatters';

@Component({
  selector: 'app-tier-prices',
  templateUrl: './tier-prices.html',
  styleUrl: './tier-prices.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TierPrices {
  readonly types = input.required<TicketDraft[]>();
  readonly detailed = input(false);
  protected readonly statusLabels = organizerLabels.shared.statusBadge.ticketType;
  protected readonly priceValid = validPrice;
  protected readonly money = formatMoneyEsVe;
  protected readonly ticketPrice = formatTicketPrice;
  protected readonly available = availableQuantity;
}
