import { TestBed } from '@angular/core/testing';
import { SeatHoldService } from './seat-hold';
import { bestBlock } from '../../data-access/seating';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { validateSelection } from '../../data-access/repositories/order-fulfillment';

describe('Seat suggestions and temporary holds', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [SeatHoldService] });
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });
  it('avoids gaps, crossing rows and missing seats on a short last row', () => {
    expect(bestBlock(8, 6, new Set(['A2', 'A4', 'A6']), 3)).toBeNull();
    expect(bestBlock(8, 6, new Set(['A2', 'A4', 'A6']), 2)?.codes).toEqual(['B1', 'B2']);
    expect(bestBlock(12, 6, new Set(), 1)?.codes).toEqual(['A3']);
  });
  it('persists a fixed deadline, rechecks it on submit and releases the block on expiry', () => {
    vi.useFakeTimers();
    const service = TestBed.inject(SeatHoldService),
      db = TestBed.inject(MockDatabase);
    const id = 'event-noches-stand-up',
      type = 'tt-standup-platea',
      seats = { [type]: ['B1', 'B2'] };
    service.open(id, seats);
    expect(service.time()).toBe('10:00');
    vi.advanceTimersByTime(90000);
    service.reserve({ [type]: ['B1'] });
    service.open(id, seats);
    expect(service.time()).toBe('8:30');
    const items = [{ ticketTypeId: type, quantity: 2, seats: ['B1', 'B2'] }];
    expect(() => validateSelection(db.snapshot(), id, items)).toThrow('reservadas');
    vi.advanceTimersByTime(510000);
    expect(service.canPay()).toBe(false);
    expect(() => validateSelection(db.snapshot(), id, items)).not.toThrow();
    service.open(id, seats);
    expect(service.expired()).toBe(true);
    expect(service.reserve(seats)).toBe(true);
    expect(service.time()).toBe('10:00');
    service.reserve({});
    expect(db.state().seatHolds).toEqual([]);
  });
  it('blocks another session until its reservation expires', () => {
    const service = TestBed.inject(SeatHoldService),
      db = TestBed.inject(MockDatabase);
    const id = 'event-noches-stand-up',
      seats = { 'tt-standup-platea': ['B3'] };
    db.update((state) => {
      state.seatHolds = [
        { eventId: id, userId: 'other', id: 'another', seats, expires: Date.now() + 10000 },
      ];
    });
    expect(service.open(id, seats)).toEqual({});
    expect(service.blocked()).toEqual(seats);
    expect(service.notice()).toContain('disponible');
  });
});
