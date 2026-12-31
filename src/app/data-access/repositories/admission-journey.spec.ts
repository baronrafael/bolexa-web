import { MockAuth } from '../../core/auth/mock-auth';
import { TestBed } from '@angular/core/testing';
import { MockDatabase } from '../mock/mock-database';
import { OrganizerRepository } from './organizer-repository';
import { EventsRepository } from './events-repository';
import { CheckoutRepository } from './checkout-repository';
import { ScannerRepository } from './scanner-repository';
import { TicketsRepository } from './tickets-repository';

it('takes a new event from publication through payment review to one recorded admission', async () => {
  localStorage.clear();
  TestBed.configureTestingModule({});
  const db = TestBed.inject(MockDatabase);
  const organizer = TestBed.inject(OrganizerRepository);
  const checkout = TestBed.inject(CheckoutRepository);
  const scanner = TestBed.inject(ScannerRepository);
  const wallet = TestBed.inject(TicketsRepository);
  const org = 'org-producciones-avila',
    buyer = 'user-andrea',
    operator = 'user-carlos-entrada';
  const event = await organizer.saveEvent(
    org,
    null,
    {
      title: 'Noche de jazz',
      description: 'Concierto de prueba',
      venueId: db.state().venues[0].id,
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      status: 'published',
      category: 'concert',
    },
    [
      {
        name: 'General',
        currency: 'USD',
        price: 12.5,
        quantityTotal: 10,
        quantitySold: 0,
        status: 'active',
      },
    ],
  );
  const listing = await TestBed.inject(EventsRepository).getEventBySlug(event.slug);
  expect(listing?.event.id).toBe(event.id);
  const order = await checkout.createOrder({
    eventId: event.id,
    userId: buyer,
    buyerName: 'Andrea Perez',
    buyerEmail: 'andrea.perez@example.com',
    items: [{ ticketTypeId: listing!.ticketTypes[0].id, quantity: 1 }],
  });
  const pending = await checkout.payOrder({
    orderId: order.id,
    paymentMethod: 'bank_transfer',
    paymentReference: 'BT-78910',
    result: 'manual_review',
  });
  expect(pending.tickets).toHaveLength(0);
  TestBed.inject(MockAuth).switchRole('organizer');
  const paid = await organizer.approveManualReviewOrder(org, event.id, order.id);
  expect(paid?.order.subtotal).toBe(12.5);
  const ticket = await wallet.getTicketById(paid!.tickets[0].id, buyer);
  expect(ticket?.status).toBe('valid');
  expect((await scanner.validateTicket(event.id, ticket!.qrCode)).status).toBe('accepted');
  expect((await scanner.checkIn(event.id, ticket!.qrCode, operator)).status).toBe('accepted');
  expect((await scanner.checkIn(event.id, ticket!.qrCode, operator)).status).toBe('already_used');
  expect((await wallet.getTicketById(ticket!.id, buyer))?.status).toBe('used');
  expect(await scanner.getEventSummary(event.id)).toMatchObject({
    totalTickets: 1,
    checkedInTickets: 1,
  });
  const attendees = await organizer.listEventAttendees(org, event.id);
  expect(attendees.map((a) => a.ticket.id)).toEqual([ticket!.id]);
}, 10000);
