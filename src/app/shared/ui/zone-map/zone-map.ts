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
import { EventDetail, TicketType } from '../../../data-access/models';
import type { Seats } from '../../../data-access/seating';
import { formatMoneyEsVe } from '../../formatting/formatters';
import { ticketAvailability } from '../ticket-type-selector/availability';

type Zone = Pick<
  TicketType,
  'seatsPerRow' | 'id' | 'name' | 'currency' | 'price' | 'quantityTotal' | 'quantitySold' | 'status'
>;
export function mappedTiers(detail: EventDetail | null) {
  const order = detail?.event.zoneOrder;
  if (
    !detail ||
    detail.event.venueId !== detail.venue.id ||
    !order ||
    order.length < 2 ||
    order.length !== detail.ticketTypes.length ||
    new Set(order).size !== order.length
  )
    return [];
  const byId = new Map(detail.ticketTypes.map((t) => [t.id, t]));
  return order.every((id) => byId.has(id)) ? order.map((id) => byId.get(id)!) : [];
}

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
  protected readonly numbered = computed(() => this.tiers().some((t) => t.seatsPerRow));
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
        price: formatMoneyEsVe(type.price, type.currency),
        count,
        disabled: !limit || full,
        stock: limit && full ? 'Límite alcanzado' : label,
      };
    }),
  );
}
