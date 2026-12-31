import { TestBed } from '@angular/core/testing';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { Transfers } from './transfers';
import { ScannerRepository } from './scanner-repository';
import { TicketsRepository } from './tickets-repository';
import { OrganizerRepository } from './organizer-repository';

describe('Ticket invitations', () => {
  const id = 'ticket-1001',
    guest = 'user-lucia',
    owner = 'user-andrea',
    operator = 'user-carlos-entrada';
  let db: MockDatabase, auth: MockAuth, service: Transfers, scanner: ScannerRepository;
  const ticket = () => db.state().tickets.find((t) => t.id === id)!;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    db = TestBed.inject(MockDatabase);
    auth = TestBed.inject(MockAuth);
    service = TestBed.inject(Transfers);
    scanner = TestBed.inject(ScannerRepository);
    auth.switchUser(owner);
  });
  it('rotates admission codes and moves only the invited ticket, preserving purchase ownership', async () => {
    const { qrCode, eventId } = ticket();
    await service.invite(id, guest);
    expect(ticket().qrCode).toBe(qrCode);
    expect(ticket().userId).toBe(owner);
    auth.switchUser(guest);
    const invitation = service.incoming()[0];
    expect(invitation).not.toHaveProperty('qrCode');
    await service.respond(id, invitation.invite, 'accept');
    expect(service.incoming()).toEqual([]);
    expect(ticket().holderName).toBe(auth.currentUser().name);
    expect(service.ownsOrder(ticket())).toBe(false);
    const wallet = TestBed.inject(TicketsRepository);
    expect(await wallet.getTicketById(id, owner)).toBeNull();
    expect((await wallet.listMyTicketItems(guest)).map((i) => i.ticket.id)).toEqual([id]);
    const attendees = await TestBed.inject(OrganizerRepository).listEventAttendees(
      'org-producciones-avila',
      eventId,
    );
    expect(attendees.find((a) => a.ticket.id === id)).toMatchObject({
      user: { id: guest },
      order: { userId: owner },
    });
    expect((await scanner.validateTicket(eventId, qrCode)).status).toBe('invalid_ticket');
    expect((await scanner.validateTicket(eventId, ticket().qrCode)).status).toBe('accepted');
  });
  it('rejects unauthorized, duplicate and stale responses', async () => {
    await service.invite(id, guest);
    const old = ticket().invitation!.id;
    await expect(service.invite(id, guest)).rejects.toThrow();
    await expect(service.respond(id, old, 'accept')).rejects.toThrow();
    await service.respond(id, old, 'cancel');
    await service.invite(id, guest);
    auth.switchUser(guest);
    await expect(service.respond(id, old, 'accept')).rejects.toThrow();
    const current = service.incoming()[0].invite;
    await expect(service.respond(id, current, 'cancel')).rejects.toThrow();
    await service.respond(id, current, 'decline');
    expect(ticket().invitation).toBeUndefined();
    expect(ticket().userId).toBe(owner);
  });
  it('blocks invalid recipients, used tickets and non-owners', async () => {
    for (const recipient of [owner, operator, 'missing'])
      await expect(service.invite(id, recipient)).rejects.toThrow();
    await expect(service.invite('ticket-1003', guest)).rejects.toThrow();
    auth.switchUser(guest);
    await expect(service.invite(id, owner)).rejects.toThrow();
  });
  it('does not finish a queued invitation under a different account', async () => {
    const pending = service.invite(id, guest);
    auth.switchUser(guest);
    await expect(pending).rejects.toThrow('La cuenta cambió');
    expect(ticket().invitation).toBeUndefined();
    expect(service.incoming()).toEqual([]);
  });

  it('withdraws a pending invitation on admission', async () => {
    await service.invite(id, guest);
    const token = ticket().invitation!.id;
    expect((await scanner.checkIn(ticket().eventId, ticket().qrCode, operator)).status).toBe(
      'accepted',
    );
    auth.switchUser(guest);
    expect(ticket().invitation).toBeUndefined();
    await expect(service.respond(id, token, 'accept')).rejects.toThrow();
  });
});
