import { TestBed } from '@angular/core/testing';
import { SeatHoldService } from './seat-hold';
import { bestBlock, rowName, seatPosition } from '../../data-access/seating';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { validateSelection } from '../../data-access/repositories/order-fulfillment';

describe('Seat suggestions and temporary holds', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [SeatHoldService] });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    localStorage.clear();
  });
  it('only ticks while this event has an active seat hold', async () => {
    vi.useFakeTimers();
    const service = TestBed.inject(SeatHoldService);
    const start = vi.spyOn(globalThis, 'setInterval');
    const stop = vi.spyOn(globalThis, 'clearInterval');
    await service.open('event-caracas-music-fest', {});
    TestBed.tick();
    expect(start).not.toHaveBeenCalled();
    await service.open('event-noches-stand-up', { 'tt-standup-platea': ['B1'] });
    TestBed.tick();
    expect(start).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    TestBed.tick();
    expect(service.time()).toBe('9:59');
    expect(start).toHaveBeenCalledOnce();
    await service.reserve({});
    TestBed.tick();
    expect(stop).toHaveBeenCalledWith(start.mock.results[0].value);
  });
  it('avoids gaps, crossing rows and missing seats on a short last row', () => {
    expect(bestBlock(8, 6, new Set(['A2', 'A4', 'A6']), 3)).toBeNull();
    expect(bestBlock(8, 6, new Set(['A2', 'A4', 'A6']), 2)?.codes).toEqual(['B1', 'B2']);
    expect(bestBlock(12, 6, new Set(), 1)?.codes).toEqual(['A3']);
  });
  it('restores numbered seats across single and multi-letter rows', () => {
    for (const row of [0, 5, 25, 26, 701, 702]) {
      expect(seatPosition(rowName(row) + '12')).toEqual({ row, number: 12 });
    }
    for (const code of ['A0', '1', 'a5', 'C04', 'AA']) expect(seatPosition(code)).toBeNull();
  });
  it('persists a fixed deadline, rechecks it on submit and releases the block on expiry', async () => {
    vi.useFakeTimers();
    const service = TestBed.inject(SeatHoldService),
      db = TestBed.inject(MockDatabase);
    const id = 'event-noches-stand-up',
      type = 'tt-standup-platea',
      seats = { [type]: ['B1', 'B2'] };
    await service.open(id, seats);
    expect(service.time()).toBe('10:00');
    vi.advanceTimersByTime(90000);
    await service.reserve({ [type]: ['B1'] });
    await service.open(id, seats);
    expect(service.time()).toBe('8:30');
    const items = [{ ticketTypeId: type, quantity: 2, seats: ['B1', 'B2'] }];
    const submit = () => validateSelection(db.snapshot(), id, items, 'user-andrea', service.id());
    expect(submit).not.toThrow();
    expect(() => validateSelection(db.snapshot(), id, items, 'other', service.id())).toThrow(
      'reserva',
    );
    vi.advanceTimersByTime(510000);
    expect(service.canPay()).toBe(false);
    expect(submit).toThrow('reserva');
    await service.open(id, seats);
    expect(service.expired()).toBe(true);
    expect(await service.reserve(seats)).toBe(true);
    expect(submit).not.toThrow();
    expect(service.time()).toBe('10:00');
    await service.reserve({});
    expect(db.state().seatHolds).toEqual([]);
  });
  it('does not lock seats for a gated event without a turn', async () => {
    const db = TestBed.inject(MockDatabase);
    const service = TestBed.inject(SeatHoldService);
    const eventId = 'event-noches-stand-up';
    db.update((s) => {
      s.events.find((e) => e.id === eventId)!.requiresQueue = true;
    });
    expect(await service.open(eventId, { 'tt-standup-platea': ['B1'] })).toEqual({});
    expect(service.notice()).toContain('turno');
    expect(db.state().seatHolds ?? []).toEqual([]);
  });
  it('blocks another session until its reservation expires', async () => {
    const service = TestBed.inject(SeatHoldService),
      db = TestBed.inject(MockDatabase);
    const id = 'event-noches-stand-up',
      seats = { 'tt-standup-platea': ['B3'] };
    db.update((state) => {
      state.seatHolds = [
        { eventId: id, userId: 'other', id: 'another', seats, expires: Date.now() + 10000 },
      ];
    });
    expect(await service.open(id, seats)).toEqual({});
    expect(service.blocked()).toEqual(seats);
    expect(service.notice()).toContain('disponible');
  });
});
