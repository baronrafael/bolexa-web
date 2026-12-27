import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface TicketPosition {
  number: number;
  count: number;
  previous?: string;
  next?: string;
}

@Component({
  selector: 'app-ticket-pager',
  imports: [RouterLink],
  templateUrl: './ticket-pager.html',
  styleUrl: './ticket-pager.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketPager {
  readonly position = input.required<TicketPosition>();
}
