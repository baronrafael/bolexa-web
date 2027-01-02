import { signal } from '@angular/core';
import { convertToParamMap } from '@angular/router';
import { createInitialMockDatabase } from '../../data-access/mock/mock-data';
import type { EventDetail } from '../../data-access/models';
import type { Seats } from '../../data-access/seating';
import { createTicketSelection, ticketCurrencyError } from './ticket-selection';

function setup() {
  const { events, venues, organizers, ticketTypes } = createInitialMockDatabase();
  const general = {
    ...ticketTypes[0],
    id: 'general',
    quantitySold: 1,
    quantityTotal: 3,
    price: 12.75,
  };
  const numbered = {
    ...general,
    id: 'numbered',
    name: 'Platea',
    seatsPerRow: 2,
    soldSeats: ['A1'],
    price: 10,
  };
  const detail = signal<EventDetail>({
    event: events[0],
    venue: venues[0],
    organizer: organizers[0],
    ticketTypes: [general, numbered, { ...general, id: 'paused', status: 'paused' }],
  });
  const hold = {
    open: vi.fn(async (_eventId: string, seats: Seats) => seats),
    reserve: vi.fn(async (_seats: Seats) => true),
  };
  return { selection: createTicketSelection(detail, hold), hold, detail };
}

describe('Ticket selection', () => {
  it('applies consecutive taps to the latest quantity without crossing the inventory limits', async () => {
    const { selection } = setup();
    const tap = (delta: number) => selection.update({ id: 'general', delta });
    expect(await Promise.all([tap(1), tap(1), tap(1)])).toEqual([true, true, false]);
    expect(selection.params()).toEqual({ general: 2 });
    expect(selection.totals().total).toBe(27.54);
    expect(await selection.update({ id: 'paused', delta: 1 })).toBe(false);
    expect(await selection.update({ id: 'numbered', delta: 1 })).toBe(false);
    expect(await Promise.all([tap(-1), tap(-1), tap(-1)])).toEqual([true, true, false]);
    expect(selection.params()).toEqual({});
    expect(selection.count()).toBe(0);
  });
  it('uses the same tickets for the summary, URL, seat hold and order', async () => {
    const { selection, hold } = setup();
    await selection.restore(
      convertToParamMap({ general: '9', numbered: 'B1,A2', city: 'Caracas' }),
    );
    expect(selection.count()).toBe(4);
    expect(selection.params()).toEqual({ general: 2, numbered: 'B1,A2' });
    expect(selection.items()[1].label).toBe('Platea · B1, A2');
    expect(selection.totals()).toEqual({
      subtotal: 45.5,
      fees: 3.64,
      total: 49.14,
      currency: 'USD',
    });
    expect(await selection.update({ id: 'numbered', value: ['A2'] })).toBe(true);
    expect(hold.reserve).toHaveBeenCalledWith({ numbered: ['A2'] });
    expect(selection.quantities()).toEqual({ general: 2, numbered: 1 });
    expect(selection.orderItems()).toEqual([
      { ticketTypeId: 'general', quantity: 2 },
      { ticketTypeId: 'numbered', quantity: 1, seats: ['A2'] },
    ]);
    expect(await selection.update({ id: 'numbered', value: [] })).toBe(true);
    expect(selection.params()).toEqual({ general: 2 });
    expect(selection.totals().total).toBe(27.54);
  });

  it('rejects mismatched, unavailable, fractional and oversold selections before reserving', async () => {
    const { selection, hold } = setup();
    await selection.restore(convertToParamMap({ general: '1.5', numbered: 'A1', paused: '1' }));
    for (const change of [
      { id: 'missing', value: 1 },
      { id: 'paused', value: 1 },
      { id: 'general', value: 3 },
      { id: 'general', value: -1 },
      { id: 'general', value: 0.5 },
      { id: 'general', value: ['A2'] },
      { id: 'numbered', value: 1 },
      { id: 'numbered', value: ['A2', 'A2'] },
      { id: 'numbered', value: ['A1'] },
      { id: 'numbered', value: ['B2'] },
    ])
      expect(await selection.update(change)).toBe(false);
    expect(hold.reserve).not.toHaveBeenCalled();
    expect(selection.count()).toBe(0);
    expect(selection.orderItems()).toEqual([]);
    expect(selection.params()).toEqual({});
  });

  it('keeps the last accepted seats when a reservation fails and drops lost seats on restore', async () => {
    const { selection, hold } = setup();
    await selection.update({ id: 'numbered', value: ['A2'] });
    hold.reserve.mockResolvedValueOnce(false);
    expect(await selection.update({ id: 'numbered', value: ['B1'] })).toBe(false);
    expect(selection.params()).toEqual({ numbered: 'A2' });
    expect(selection.count()).toBe(1);
    hold.open.mockResolvedValueOnce({});
    await selection.restore(convertToParamMap({ numbered: 'A2', general: '1' }));
    expect(selection.params()).toEqual({ general: 1 });
    expect(selection.totals().total).toBe(13.77);
    selection.reset();
    expect(selection.items()).toEqual([]);
  });

  it('keeps the event currency when empty and flags mixed currencies', () => {
    const { selection, detail } = setup();
    const types = detail().ticketTypes;
    expect(ticketCurrencyError([])).toBeNull();
    expect(ticketCurrencyError([...types, { ...types[0], currency: 'VES' }])).toContain('monedas');
    detail.update((data) => ({
      ...data,
      ticketTypes: types.map((type) => ({ ...type, currency: 'VES' })),
    }));
    expect(ticketCurrencyError(detail().ticketTypes)).toBeNull();
    expect(selection.totals().currency).toBe('VES');
  });
});
