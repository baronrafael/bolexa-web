import { computed, signal, type Signal } from '@angular/core';
import type { ParamMap, Params } from '@angular/router';
import { availableQuantity } from '../../data-access/event-availability';
import type { CreateOrderInput, EventDetail, TicketType } from '../../data-access/models';
import { calculateOrderTotals } from '../../data-access/pricing/checkout-pricing';
import { seatLabel, type Seats, validSeats } from '../../data-access/seating';
import type { SeatHoldService } from './seat-hold';

export interface TicketOption {
  type: TicketType;
  quantity: number;
  seats?: string[];
}

export type TicketChange = { id: string; value: number | string[] } | { id: string; delta: number };

export function ticketCurrencyError(types: TicketType[]): string | null {
  return types.some((type) => type.currency !== types[0].currency)
    ? 'La venta está pausada porque hay entradas en distintas monedas. Contacta al organizador.'
    : null;
}

function canSelectSeats(type: TicketType, codes: string[]): boolean {
  return (
    !!type.seatsPerRow &&
    codes.length <= availableQuantity(type) &&
    validSeats(type, codes, codes.length)
  );
}

// Each page owns its selection. Only the seat hold survives the trip to checkout.
export function createTicketSelection(
  detail: Signal<EventDetail | null>,
  hold: Pick<SeatHoldService, 'open' | 'reserve'>,
) {
  const general = signal<Record<string, number>>({});
  const seats = signal<Seats>({});
  const options = computed<TicketOption[]>(() =>
    (detail()?.ticketTypes ?? []).map((type) => ({
      type,
      seats: seats()[type.id],
      quantity: type.seatsPerRow ? (seats()[type.id]?.length ?? 0) : (general()[type.id] ?? 0),
    })),
  );
  const selected = computed(() => options().filter(({ quantity }) => quantity > 0));
  const items = computed(() =>
    selected().map(({ type, quantity, seats }) => ({
      currency: type.currency,
      label: seatLabel(type.name, seats),
      quantity,
      unitPrice: type.price,
    })),
  );
  const totals = computed(() => calculateOrderTotals(items(), detail()?.ticketTypes[0]?.currency));
  const count = computed(() => selected().reduce((sum, item) => sum + item.quantity, 0));
  const quantities = computed(() =>
    Object.fromEntries(selected().map(({ type, quantity }) => [type.id, quantity])),
  );
  const params = computed<Params>(() =>
    Object.fromEntries(
      selected().map(({ type, quantity, seats }) => [type.id, seats?.join(',') ?? quantity]),
    ),
  );
  const orderItems = computed<CreateOrderInput['items']>(() =>
    selected().map(({ type, quantity, seats }) => ({ ticketTypeId: type.id, quantity, seats })),
  );

  let revision = 0;
  function reset() {
    revision++;
    general.set({});
    seats.set({});
  }

  async function update(change: TicketChange) {
    const { id } = change;
    // Multiple taps can arrive before Angular paints a fresh counter value.
    const value = 'delta' in change ? (general()[id] ?? 0) + change.delta : change.value;
    const type = detail()?.ticketTypes.find((type) => type.id === id);
    if (!type || type.status !== 'active') return false;
    if (Array.isArray(value)) {
      if (!canSelectSeats(type, value)) return false;
      const next = { ...seats(), [id]: value };
      const request = ++revision;
      if (!(await hold.reserve(next)) || revision !== request) return false;
      seats.set(next);
    } else {
      if (
        type.seatsPerRow ||
        !Number.isSafeInteger(value) ||
        value < 0 ||
        value > availableQuantity(type)
      )
        return false;
      general.update((current) => ({ ...current, [id]: value }));
    }
    return true;
  }

  async function restore(query: ParamMap) {
    const request = ++revision;
    const event = detail();
    if (!event) return;
    const tickets: Record<string, number> = {};
    const numbered: Seats = {};
    for (const type of event.ticketTypes) {
      const raw = query.get(type.id);
      const limit = availableQuantity(type);
      if (!raw || !limit) continue;
      if (type.seatsPerRow) {
        const codes = raw.split(',');
        if (canSelectSeats(type, codes)) numbered[type.id] = codes;
      } else {
        const count = Number(raw);
        if (Number.isSafeInteger(count) && count > 0) tickets[type.id] = Math.min(count, limit);
      }
    }
    general.set(tickets);
    const restored = await hold.open(event.event.id, numbered);
    if (revision === request) seats.set(restored);
  }

  return {
    options,
    seats: seats.asReadonly(),
    quantities,
    items,
    count,
    totals,
    params,
    orderItems,
    update,
    reset,
    restore,
  };
}
