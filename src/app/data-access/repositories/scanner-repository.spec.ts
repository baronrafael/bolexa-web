import { TestBed } from '@angular/core/testing';
import { MockDatabase } from '../mock/mock-database';
import { ScannerRepository } from './scanner-repository';

describe('ScannerRepository', () => {
  let database: MockDatabase;
  let repository: ScannerRepository;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    database = TestBed.inject(MockDatabase);
    repository = TestBed.inject(ScannerRepository);
    database.reset();
  });

  it('validates a valid ticket for the selected event', async () => {
    const result = await repository.validateTicket('event-caracas-music-fest', 'BLX-CMF-GEN-1001');

    expect(result.status).toBe('accepted');
    expect(result.ticket?.id).toBe('ticket-1001');
  });

  it('marks a ticket used and rejects duplicate scans', async () => {
    const checkIn = await repository.checkIn(
      'event-caracas-music-fest',
      'BLX-CMF-GEN-1001',
      'user-carlos-entrada',
    );
    const duplicate = await repository.validateTicket(
      'event-caracas-music-fest',
      'BLX-CMF-GEN-1001',
    );

    expect(checkIn.status).toBe('accepted');
    expect(checkIn.checkedInAt).toBeTruthy();
    expect(duplicate.status).toBe('already_used');
  });

  it('rejects invalid and wrong-event scans', async () => {
    const invalid = await repository.validateTicket('event-caracas-music-fest', 'not-a-real-qr');
    const wrongEvent = await repository.validateTicket('event-lecheria-10k', 'BLX-CMF-GEN-1001');

    expect(invalid.status).toBe('invalid_ticket');
    expect(wrongEvent.status).toBe('wrong_event');
  });

  const eventId = 'event-caracas-music-fest';
  const code = 'BLX-CMF-GEN-1001';
  const user = 'user-carlos-entrada';
  it('commits only one concurrent check-in and returns the updated ticket', async () => {
    const before = database.state().checkIns.length;
    const results = await Promise.all([
      repository.checkIn(eventId, code, user),
      repository.checkIn(eventId, '  ' + code.toLowerCase(), user),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['accepted', 'already_used']);
    expect(
      results.every((r) => r.ticket?.status === 'used' && r.checkedInAt === r.ticket.checkedInAt),
    ).toBe(true);
    expect(database.state().checkIns).toHaveLength(before + 1);
  });
  it('rechecks the closing time before admission', async () => {
    expect((await repository.validateTicket(eventId, code)).status).toBe('accepted');
    database.update((state) => {
      const event = state.events.find((e) => e.id === eventId)!;
      event.startsAt = new Date(Date.now() - 7200000).toISOString();
      event.endsAt = new Date(Date.now() - 1000).toISOString();
    });
    expect((await repository.checkIn(eventId, code, user)).message).toContain('finalizó');
    expect(database.state().tickets[0].status).toBe('valid');
  });
  it('ignores refunded and cancelled tickets in the entry count', async () => {
    database.update((state) => {
      state.tickets[0].status = 'refunded';
      state.tickets[1].status = 'cancelled';
    });
    expect(await repository.getEventSummary(eventId)).toMatchObject({
      totalTickets: 1,
      checkedInTickets: 1,
    });
    expect((await repository.checkIn(eventId, code, user)).status).toBe('refunded');
  });
  it('rejects unpaid orders, other roles and cross-event personal details', async () => {
    expect((await repository.checkIn(eventId, code, 'user-andrea')).status).toBe('invalid_ticket');
    expect((await repository.validateTicket('wrong', code)).ticket).toBeUndefined();
    database.update((state) => {
      state.orders[0].status = 'pending';
    });
    expect((await repository.checkIn(eventId, code, user)).status).toBe('invalid_ticket');
  });
});
