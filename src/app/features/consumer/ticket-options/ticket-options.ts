import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Seats } from '../../../data-access/seating';
import { SeatGrid } from '../../../shared/ui/seat-grid/seat-grid';
import { TicketTypeSelector } from '../../../shared/ui/ticket-type-selector/ticket-type-selector';
import type { TicketChange, TicketOption } from '../ticket-selection';

@Component({
  selector: 'app-ticket-options',
  imports: [SeatGrid, TicketTypeSelector],
  templateUrl: './ticket-options.html',
  styleUrl: './ticket-options.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketOptions {
  readonly options = input.required<TicketOption[]>();
  readonly held = input.required<Seats>();
  readonly readOnly = input(false);
  readonly editor = input(false);
  readonly single = input(false);
  readonly selectionChange = output<TicketChange>();
}
