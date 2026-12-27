import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import {
  type TicketDraft,
  type TicketFieldErrors,
  validPrice,
  validSeatWidth,
} from '../../../../data-access/event-rules';
import type { TicketTypeStatus } from '../../../../data-access/models';
import { formatTicketPrice } from '../../../../shared/formatting/formatters';
import { SeatGrid } from '../../../../shared/ui/seat-grid/seat-grid';

@Component({
  selector: 'app-ticket-tier-editor',
  imports: [SeatGrid],
  templateUrl: './ticket-tier-editor.html',
  styleUrl: './ticket-tier-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketTierEditor {
  readonly ticket = input.required<TicketDraft>();
  readonly index = input.required<number>();
  readonly errors = input<TicketFieldErrors>();
  readonly edited = output<Partial<TicketDraft>>();
  readonly removed = output<void>();

  protected readonly buyerPrice = computed(() =>
    validPrice(this.ticket().price) ? formatTicketPrice(this.ticket()) : null,
  );
  protected readonly statuses: TicketTypeStatus[] = ['active', 'paused', 'sold_out'];
  protected readonly statusLabels = organizerLabels.shared.statusBadge.ticketType;
  protected readonly priceValid = validPrice;
  protected readonly countValid = Number.isSafeInteger;
  protected readonly validWidth = computed(() => validSeatWidth(this.ticket().seatsPerRow));

  protected setStatus(value: string) {
    const status = this.statuses.find((s) => s === value);
    if (status) this.edited.emit({ status });
  }
}
