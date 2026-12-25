import { TestBed } from '@angular/core/testing';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { ResaleRepository } from './resale';
import { ScannerRepository } from './scanner-repository';
import { Transfers } from './transfers';

describe('Local resale', () => {
  const id = 'ticket-1001',
    owner = 'user-andrea',
    buyer = 'user-lucia';
  let db: MockDatabase,
    auth: MockAuth,
    market: ResaleRepository,
    scanner: ScannerRepository,
    transfers: Transfers;
  const ticket = () => db.state().tickets.find((t) => t.id === id)!;
  const offers = () => market.offers(null, Date.now());
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    db = TestBed.inject(MockDatabase);
    auth = TestBed.inject(MockAuth);
    market = TestBed.inject(ResaleRepository);
    scanner = TestBed.inject(ScannerRepository);
    transfers = TestBed.inject(Transfers);
    auth.switchUser(owner);
  });

  it('freezes admission and transfer, and restores a different QR after withdrawal', async () => {
    const { eventId, qrCode } = ticket();
    const offer = await market.publish(id);
    const frozen = ticket().qrCode;
    expect(frozen).not.toBe(qrCode);
    expect((await scanner.validateTicket(eventId, qrCode)).status).toBe('invalid_ticket');
    expect((await scanner.validateTicket(eventId, frozen)).status).toBe('invalid_ticket');
    const attendees = await scanner.listAttendees(eventId);
    expect(attendees.find((a) => a.ticket.id === id)?.ticket).toMatchObject({
      status: 'listed',
      qrCode: '',
    });
    expect(() => transfers.invite(id, buyer)).toThrow();
    await expect(market.publish(id)).rejects.toThrow();
    await expect(market.simulatePurchase(offer, 'approved')).rejects.toThrow();
    await market.withdraw(offer);
    expect([qrCode, frozen]).not.toContain(ticket().qrCode);
    expect((await scanner.validateTicket(eventId, ticket().qrCode)).status).toBe('accepted');
    expect(offers()).toEqual([]);
  });

  it('sells only once, issues a fresh code and preserves original price, order and inventory', async () => {
    const original = db.snapshot();
    const offer = await market.publish(id);
    const frozen = ticket().qrCode;
    auth.switchUser(buyer);
    expect(market.forOwner(id, Date.now())).toBeUndefined();
    await expect(market.withdraw(offer)).rejects.toThrow();
    const [listing] = offers();
    expect(listing).toMatchObject({ id: offer, price: 35, currency: 'USD', manageId: null });
    for (const key of [
      'qrCode',
      'holderName',
      'holderEmail',
      'sellerId',
      'userId',
      'orderId',
      'ticketId',
    ])
      expect(listing).not.toHaveProperty(key);
    await expect(market.simulatePurchase(offer, 'declined')).rejects.toThrow(/rechazado/);
    expect(ticket()).toMatchObject({ userId: owner, listing: { id: offer } });
    expect(db.state().buyerUpdates ?? []).toEqual([]);
    const attempts = await Promise.allSettled([
      market.simulatePurchase(offer, 'approved'),
      market.simulatePurchase(offer, 'approved'),
    ]);
    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    expect(ticket().userId).toBe(buyer);
    expect(ticket().holderEmail).toBe(auth.currentUser().email);
    expect(ticket().listing).toBeUndefined();
    expect(db.state().ticketTypes).toEqual(original.ticketTypes);
    expect(db.state().orders).toEqual(original.orders);
    expect(db.state().tickets.length).toBe(original.tickets.length);
    expect(db.state().buyerUpdates?.map((n) => n.userId)).toEqual([owner, buyer]);
    const { eventId, qrCode } = ticket();
    expect((await scanner.validateTicket(eventId, frozen)).status).toBe('invalid_ticket');
    expect((await scanner.validateTicket(eventId, qrCode)).status).toBe('accepted');
    auth.switchUser('user-carlos-entrada');
    expect((await scanner.checkIn(eventId, qrCode, 'user-carlos-entrada')).status).toBe('accepted');
    expect((await scanner.checkIn(eventId, qrCode, 'user-carlos-entrada')).status).toBe(
      'already_used',
    );
    auth.switchUser(buyer);
    await expect(market.publish(id)).rejects.toThrow();
  });

  it('prevents stale requests from buying a replacement offer and checks eligibility again at purchase', async () => {
    const old = await market.publish(id);
    await market.withdraw(old);
    const current = await market.publish(id);
    auth.switchUser(buyer);
    await expect(market.simulatePurchase(old, 'approved')).rejects.toThrow();
    db.update((s) => {
      s.orderItems[0].unitPrice = 12;
    });
    expect(offers()).toEqual([]);
    await expect(market.simulatePurchase(current, 'approved')).rejects.toThrow();
    db.update((s) => {
      s.orderItems[0].unitPrice = 35;
      s.events.find((e) => e.id === ticket().eventId)!.startsAt = new Date(
        Date.now() - 100,
      ).toISOString();
    });
    await expect(market.simulatePurchase(current, 'approved')).rejects.toThrow();
    auth.switchUser(owner);
    await market.withdraw(current);
    expect(ticket().listing).toBeUndefined();
    await expect(market.publish(id)).rejects.toThrow();
  });

  it('rejects invitations in progress, refunded or foreign orders and non-consumer profiles', async () => {
    auth.switchUser(buyer);
    await expect(market.publish(id)).rejects.toThrow();
    auth.switchUser('user-carlos-entrada');
    await expect(market.publish(id)).rejects.toThrow();
    auth.switchUser(owner);
    transfers.invite(id, buyer);
    await expect(market.publish(id)).rejects.toThrow();
    transfers.respond(id, ticket().invitation!.id, 'cancel');
    db.update((s) => {
      s.orders[0].status = 'refunded';
    });
    await expect(market.publish(id)).rejects.toThrow();
  });
});
