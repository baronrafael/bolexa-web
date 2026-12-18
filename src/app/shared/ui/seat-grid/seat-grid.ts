import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { TicketDraft } from '../../../data-access/event-rules';
import { bestBlock, rowName } from '../../../data-access/seating';
import { formatMoneyEsVe } from '../../formatting/formatters';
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
  protected applySuggestion() {
    const pick = this.suggestion();
    if (!pick) return;
    this.start.set(Math.floor(pick.row / 4) * 4);
    this.changeSeats.emit(pick.codes);
  }
  readonly preview = input(false);
  readonly changeSeats = output<string[]>();
  protected readonly money = formatMoneyEsVe;
  protected readonly stock = computed(() => ticketAvailability(this.type()));
  protected readonly width = computed(() => this.type().seatsPerRow ?? 1);
  protected readonly rowCount = computed(() => Math.ceil(this.type().quantityTotal / this.width()));
  protected readonly start = linkedSignal({ source: this.rowCount, computation: () => 0 });
  protected readonly rows = computed(() => {
    const width = this.width(),
      start = this.start(),
      taken = new Set(this.type().soldSeats);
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
              held: this.held().includes(code),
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
