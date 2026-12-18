import { validSeats } from '../../data-access/seating';
import { ParamMap, Params } from '@angular/router';
import { TicketType } from '../../data-access/models';

export type Seats = Partial<Record<string, string[]>>;
export function seatsFromUrl(types: TicketType[], params: ParamMap): Seats {
  const result: Seats = {};
  for (const t of types) {
    const codes = params.get(t.id)?.split(',');
    if (
      t.seatsPerRow &&
      t.status === 'active' &&
      codes?.length &&
      codes.length <= t.quantityTotal - t.quantitySold &&
      validSeats(t, codes, codes.length)
    )
      result[t.id] = codes;
  }
  return result;
}

export function selectionFromUrl(
  types: TicketType[],
  params: ParamMap,
  seats = seatsFromUrl(types, params),
): Record<string, number> {
  const quantities: Record<string, number> = {};
  for (const type of types) {
    const count = type.seatsPerRow ? (seats[type.id]?.length ?? 0) : Number(params.get(type.id));
    const left = type.quantityTotal - type.quantitySold;
    if (type.status === 'active' && left > 0 && Number.isSafeInteger(count) && count > 0)
      quantities[type.id] = Math.min(count, left);
  }
  return quantities;
}

export function catalogFilters(params: ParamMap | undefined): Params {
  const result: Params = {};
  for (const key of ['search', 'category', 'date', 'city', 'available', 'sort']) {
    if (params?.has(key)) result[key] = params.get(key);
  }
  if (params?.get('from') === 'favorites') result['from'] = 'favorites';
  return result;
}
