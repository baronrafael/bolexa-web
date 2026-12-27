import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { TicketDraft } from '../../../data-access/event-rules';
import { bestBlock, rowName, seatPosition } from '../../../data-access/seating';
import { formatTicketPrice } from '../../formatting/formatters';
import { ticketAvailability } from '../ticket-type-selector/availability';

@Component({
  selector: 'app-seat-grid',
  templateUrl: './seat-grid.html',
  styleUrl: './seat-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatGrid {
  readonly type = input.required<TicketDraft>();
  readonly selected = input<string[]>([]);
  readonly held = input<string[]>([]);
  protected readonly size = signal(2);
  protected readonly sizes = computed(() =>
    Array.from({ length: Math.min(this.width(), this.type().quantityTotal) }, (_, i) => i + 1),
  );
  protected readonly groupSize = computed(() => Math.min(this.size(), this.sizes().length));
  protected readonly suggestion = computed(() =>
    this.preview() || !this.stock().limit
      ? null
      : bestBlock(
          this.type().quantityTotal,
          this.width(),
          new Set([...(this.type().soldSeats ?? []), ...this.held()]),
          this.groupSize(),
        ),
  );
  protected readonly suggestionSelected = computed(() => {
    const codes = this.suggestion()?.codes;
    return (
      !!codes &&
      codes.length === this.selected().length &&
      codes.every((code) => this.selected().includes(code))
    );
  });
  protected applySuggestion() {
    const pick = this.suggestion();
    if (!pick || this.suggestionSelected()) return;
    this.start.set(Math.floor(pick.row / 4) * 4);
    this.changeSeats.emit(pick.codes);
  }
  readonly preview = input(false);
  readonly changeSeats = output<string[]>();
  protected readonly ticketPrice = formatTicketPrice;
  protected readonly stock = computed(() => ticketAvailability(this.type(), this.held().length));
  protected readonly width = computed(() => this.type().seatsPerRow ?? 1);
  protected readonly rowCount = computed(() => Math.ceil(this.type().quantityTotal / this.width()));
  // Open at the restored seat, then leave pagination under the buyer's control.
  protected readonly start = linkedSignal(() => {
    const rows = this.rowCount();
    const seat = seatPosition(untracked(this.selected).at(-1) ?? '');
    return seat && seat.row < rows ? Math.floor(seat.row / 4) * 4 : 0;
  });
  protected readonly rows = computed(() => {
    const width = this.width(),
      start = this.start(),
      taken = new Set(this.type().soldSeats),
      held = new Set(this.held());
    return Array.from({ length: Math.min(4, this.rowCount() - start) }, (_, offset) => {
      const index = start + offset,
        label = rowName(index);
      return {
        label,
        seats: Array.from(
          { length: Math.min(width, this.type().quantityTotal - index * width) },
          (_, i) => {
            const code = label + (i + 1);
            return {
              code,
              number: i + 1,
              taken: taken.has(code),
              held: held.has(code),
            };
          },
        ),
      };
    });
  });
  protected toggle(code: string) {
    const list = this.selected();
    this.changeSeats.emit(
      list.includes(code) ? list.filter((item) => item !== code) : [...list, code],
    );
  }
}
