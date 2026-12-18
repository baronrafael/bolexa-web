import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { EventDetail, TicketType } from '../../../data-access/models';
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
  protected readonly numbered = computed(() => this.tiers().some((t) => t.seatsPerRow));
  readonly add = output<string>();
  protected readonly zones = computed(() =>
    this.tiers().map((type) => {
      const { limit, label } = ticketAvailability(type);
      const count = this.quantities()[type.id] ?? 0;
      return {
        numbered: !!type.seatsPerRow,
        id: type.id,
        name: type.name,
        price: formatMoneyEsVe(type.price, type.currency),
        count,
        disabled: count >= limit,
        stock: limit && count >= limit ? 'Límite alcanzado' : label,
      };
    }),
  );
}
