import { MockAuth } from '../../core/auth/mock-auth';
import { TestBed } from '@angular/core/testing';
import { MockDatabase } from '../mock/mock-database';
import { CheckoutRepository } from './checkout-repository';
import { OrganizerRepository } from './organizer-repository';

describe('OrganizerRepository', () => {
  let checkoutRepository: CheckoutRepository;
  let database: MockDatabase;
  let repository: OrganizerRepository;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    checkoutRepository = TestBed.inject(CheckoutRepository);
    database = TestBed.inject(MockDatabase);
    repository = TestBed.inject(OrganizerRepository);
    database.reset();
    // Exercise unrestricted inventory and payment rules independently of the queue.
    database.update((s) => {
      s.events.find((e) => e.id === 'event-caracas-music-fest')!.requiresQueue = false;
    });
  });

  it('approves manual-review orders and issues valid tickets once', async () => {
    const order = await createManualReviewOrder(2);

    const approvedOrder = await repository.approveManualReviewOrder(
      'org-producciones-avila',
      'event-caracas-music-fest',
      order.id,
    );
    const duplicateApproval = await repository.approveManualReviewOrder(
      'org-producciones-avila',
      'event-caracas-music-fest',
      order.id,
    );
    const tickets = database.snapshot().tickets.filter((ticket) => ticket.orderId === order.id);

    expect(approvedOrder?.order.status).toBe('paid');
    expect(duplicateApproval?.order.status).toBe('paid');
    expect(tickets).toHaveLength(2);
    expect(tickets.every((ticket) => ticket.status === 'valid')).toBe(true);
  });

  it.each([true, false])(
    'only applies the first of two opposing decisions, approval first %s',
    async (first) => {
      const order = await createManualReviewOrder(1);
      const decide = (approve: boolean) =>
        approve
          ? repository.approveManualReviewOrder('org-producciones-avila', order.eventId, order.id)
          : repository.rejectManualReviewOrder('org-producciones-avila', order.eventId, order.id);
      const winner = await decide(first);
      const stale = await decide(!first);
      expect(winner?.applied).toBe(true);
      expect(stale?.applied).toBe(false);
      expect(stale?.order.status).toBe(first ? 'paid' : 'cancelled');
      expect(stale?.tickets).toHaveLength(first ? 1 : 0);
    },
  );

  it('rejects manual-review orders without issuing tickets', async () => {
    const order = await createManualReviewOrder(1);

    const rejectedOrder = await repository.rejectManualReviewOrder(
      'org-producciones-avila',
      'event-caracas-music-fest',
      order.id,
    );
    const tickets = database.snapshot().tickets.filter((ticket) => ticket.orderId === order.id);

    expect(rejectedOrder?.order.status).toBe('cancelled');
    expect(tickets).toHaveLength(0);
  });

  it('separates inventory, paid items and review orders across all upcoming events', async () => {
    const pending = await createManualReviewOrder(3);
    database.update((state) => {
      for (let i = 0; i < 6; i++) state.events.push({ ...state.events[0], id: 'new-' + i });
      state.orders.push({
        ...state.orders[0],
        eventId: 'new-0',
        id: 'ves',
        currency: 'VES',
        subtotal: 72.55,
      });
      state.orderItems.push({
        ...state.orderItems[0],
        id: 'external-line',
        orderId: pending.id,
        quantity: 20,
      });
      state.orders.push({ ...state.orders[0], eventId: 'other', id: 'external', subtotal: 9999 });
    });
    const summary = await repository.getDashboard('org-producciones-avila');
    expect(summary.upcomingEvents.length).toBeGreaterThan(4);
    expect(summary.ticketsSold).toBe(3);
    expect(summary.paidCount).toBe(3);
    expect(summary.revenueByCurrency).toEqual({ USD: 145, VES: 72.55 });
    expect(summary.reviewQueue).toEqual([{ eventId: pending.eventId, count: 1 }]);
    expect(summary.recentOrders.some((order) => order.id === pending.id)).toBe(true);
    expect(summary.recentOrders.some((order) => order.id === 'external')).toBe(false);
    expect(summary.checkIns).toBe(1);
  });
  it('keeps historical buyer details after editing the profile', async () => {
    const order = await createManualReviewOrder(1);
    database.update((state) => {
      state.users[0].name = 'Changed';
    });
    const orders = await repository.listEventOrders('org-producciones-avila', order.eventId);
    expect(orders.find((entry) => entry.order.id === order.id)?.buyer.name).toBe(
      'Comprador Manual',
    );
  });
  it('cannot approve an existing review with a reference already settled elsewhere', async () => {
    const review = await createManualReviewOrder(1);
    database.update((state) =>
      state.orders.push({
        ...review,
        id: 'duplicate-legacy',
        status: 'paid',
        paymentMethod: 'bank_transfer',
        paymentReference: ' bt-test ',
      }),
    );
    const before = database.snapshot();
    await expect(
      repository.approveManualReviewOrder('org-producciones-avila', review.eventId, review.id),
    ).rejects.toThrow('referencia');
    expect(database.state()).toEqual(before);
  });
  it('merges separate edits and rejects an outdated edit of the same price', async () => {
    const original = database.snapshot().ticketTypes.find((t) => t.id === 'tt-final-general')!;
    const save = (change: Partial<typeof original>) =>
      repository.updateTicketType(
        'org-producciones-avila',
        original.eventId,
        original.id,
        { ...original, ...change },
        original,
      );
    await Promise.all([save({ price: 30 }), save({ quantityTotal: 4850 })]);
    await expect(save({ price: 29 })).rejects.toThrow('otra pestaña');
    expect(database.state().ticketTypes.find((t) => t.id === original.id)).toMatchObject({
      price: 30,
      quantityTotal: 4850,
    });
  });
  async function createManualReviewOrder(quantity: number) {
    const order = await checkoutRepository.createOrder({
      eventId: 'event-caracas-music-fest',
      userId: 'user-andrea',
      buyerName: 'Comprador Manual',
      buyerEmail: 'manual@example.com',
      items: [{ ticketTypeId: 'tt-cmf-general', quantity }],
    });

    await checkoutRepository.payOrder({
      orderId: order.id,
      paymentMethod: 'bank_transfer',
      paymentReference: 'BT-TEST',
      result: 'manual_review',
    });

    TestBed.inject(MockAuth).switchRole('organizer');
    return order;
  }
});
