import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { bestBlock } from '../../../../data-access/seating';
import type { TicketOption } from '../../ticket-selection';
import { formatTicketPrice } from '../../../../shared/formatting/formatters';
import { ticketAvailability } from '../../../../shared/ui/ticket-type-selector/availability';
@Component({
  selector: 'app-seat-choices',
  templateUrl: './seat-choices.html',
  styleUrl: './seat-choices.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatChoices {
  readonly zone = input.required<TicketOption>();
  readonly held = input.required<string[]>();
  readonly suggest = output<string[]>();
  readonly remove = output<string>();
  protected readonly price = formatTicketPrice;
  protected readonly size = signal(2);
  protected readonly sizes = computed(() => {
    const { quantityTotal, seatsPerRow } = this.zone().type;
    return Array.from({ length: Math.min(quantityTotal, seatsPerRow!) }, (_, i) => i + 1);
  });
  protected readonly stock = computed(() =>
    ticketAvailability(this.zone().type, this.held().length),
  );
  protected readonly suggestion = computed(() => {
    const type = this.zone().type;
    const size = Math.min(this.size(), this.sizes().length);
    return size <= this.stock().limit
      ? bestBlock(
          type.quantityTotal,
          type.seatsPerRow!,
          new Set([...(type.soldSeats ?? []), ...this.held()]),
          size,
        )?.codes
      : undefined;
  });
  protected readonly selected = computed(() => {
    const codes = this.suggestion();
    const seats = this.zone().seats;
    return (
      !!codes && !!seats && codes.length === seats.length && codes.every((c) => seats.includes(c))
    );
  });
  protected readonly label = computed(() => {
    const seats = this.suggestion();
    if (!this.stock().limit) return this.stock().label;
    if (!seats) return 'Sin butacas juntas';
    if (this.selected()) return seats.length === 1 ? 'Butaca elegida' : 'Butacas juntas';
    return 'Elegir ' + seats.join(seats.length === 2 ? ' y ' : ', ');
  });
}
