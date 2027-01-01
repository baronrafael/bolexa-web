import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { TicketOption } from '../../../ticket-selection';

@Component({
  selector: 'app-zone-plan',
  templateUrl: './zone-plan.html',
  styleUrl: './zone-plan.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZonePlan {
  readonly zones = input.required<TicketOption[]>();
  readonly active = input.required<string>();
  readonly expanded = input(false);
  readonly inspect = output<string>();
}
