import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { seatRows } from '../../../../data-access/seating';
import type { TicketOption } from '../../ticket-selection';

@Component({
  selector: 'app-seat-plan',
  templateUrl: './seat-plan.html',
  styleUrl: './seat-plan.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatPlan {
  readonly zone = input.required<TicketOption>();
  readonly held = input.required<string[]>();
  readonly toggle = output<string>();
  protected readonly rows = computed(() =>
    seatRows(this.zone().type, this.held()).map((row) => ({
      ...row,
      start: 2 + Math.floor((6 - row.seats.length) / 2),
    })),
  );
  protected readonly picked = computed(() => new Set(this.zone().seats));
}
