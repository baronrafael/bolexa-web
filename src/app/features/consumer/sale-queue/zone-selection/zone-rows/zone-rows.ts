import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { availableQuantity } from '../../../../../data-access/event-availability';
import { formatTicketPrice } from '../../../../../shared/formatting/formatters';
import type { TicketChange, TicketOption } from '../../../ticket-selection';
import { SalePass } from '../../../../../shared/ui/sale-pass/sale-pass';

@Component({
  selector: 'app-zone-rows',
  imports: [SalePass],
  templateUrl: './zone-rows.html',
  styleUrls: ['./zone-rows.scss', './single-row.scss'],
  host: { '[class.single]': 'single()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneRows {
  readonly single = input(false);
  readonly zones = input.required<TicketOption[]>();
  readonly active = input.required<string>();
  readonly inspect = output<string>();
  readonly adjust = output<TicketChange>();
  protected readonly available = availableQuantity;
  protected readonly price = formatTicketPrice;
  protected readonly number = new Intl.NumberFormat('es-VE');
  protected change({ type, quantity }: TicketOption, step: number, opposite: HTMLButtonElement) {
    const limit = this.available(type);
    const value = Math.min(limit, quantity + step);
    this.adjust.emit({ id: type.id, value });
    if (value === 0 || value === limit) opposite.focus({ preventScroll: true });
  }
}
