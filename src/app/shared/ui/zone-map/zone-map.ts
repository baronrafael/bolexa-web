import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  output,
} from '@angular/core';
import type { TicketType } from '../../../data-access/models';
import type { Seats } from '../../../data-access/seating';
import { formatTicketPrice } from '../../formatting/formatters';
import { ticketAvailability } from '../ticket-type-selector/availability';

type Zone = Pick<
  TicketType,
  'seatsPerRow' | 'id' | 'name' | 'currency' | 'price' | 'quantityTotal' | 'quantitySold' | 'status'
>;
export { mappedTiers } from './mapped-tiers';

@Component({
  selector: 'app-zone-map',
  templateUrl: './zone-map.html',
  styleUrl: './zone-map.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneMap {
  readonly tiers = input.required<Zone[]>();
  readonly preview = input(false);
  readonly quantities = input<Record<string, number>>({});
  readonly held = input<Seats>({});
  readonly showSeats = output<string>();
  readonly quantityChange = output<{ id: string; value: number }>();
  private readonly injector = inject(Injector);

  protected remove(id: string, count: number, zone: HTMLButtonElement) {
    this.quantityChange.emit({ id, value: count - 1 });
    // The minus button disappears when the last ticket is removed.
    if (count === 1)
      afterNextRender(() => zone.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected readonly zones = computed(() =>
    this.tiers().map((type) => {
      const { limit, label } = ticketAvailability(type, this.held()[type.id]?.length);
      const count = this.quantities()[type.id] ?? 0;
      const full = !type.seatsPerRow && count >= limit;
      return {
        numbered: !!type.seatsPerRow,
        id: type.id,
        name: type.name,
        price: formatTicketPrice(type),
        count,
        disabled: !limit || full,
        stock: limit && full ? 'Límite alcanzado' : label,
      };
    }),
  );
}
