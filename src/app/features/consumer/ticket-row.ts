import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge';
import { ticketLabels, type TicketState } from '../../data-access/ticket-state';

@Component({
  selector: 'a[appTicketRow],div[appTicketRow]',
  imports: [StatusBadge],
  templateUrl: './ticket-row.html',
  styleUrl: './ticket-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketRow {
  readonly state = input.required<TicketState | 'transferred'>({ alias: 'appTicketRow' });
  readonly position = input.required<number>();
  readonly count = input.required<number>();
  readonly holder = input<string>();
  readonly invited = input(false);
  readonly highlight = input(false);
  readonly receipt = input(false);
  protected readonly labels = ticketLabels;
}
