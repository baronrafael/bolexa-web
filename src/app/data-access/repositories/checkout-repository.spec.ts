import { OrganizerRepository } from './organizer-repository';
import { EventsRepository } from './events-repository';
import { formatDateEsVe } from '../../shared/formatting/formatters';
import { TestBed } from '@angular/core/testing';
import { MockDatabase } from '../mock/mock-database';
import { CheckoutRepository } from './checkout-repository';

describe('CheckoutRepository', () => {
  let database: MockDatabase;
  let repository: CheckoutRepository;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    database = TestBed.inject(MockDatabase);
    repository = TestBed.inject(CheckoutRepository);
    database.reset();
  });

  it('only copies the receipt and its related records, without exposing shared references', async () => {
    const snapshot = vi.spyOn(database, 'snapshot');
    const receipt = await repository.getConfirmation('order-1001');
    expect(snapshot).not.toHaveBeenCalled();
    expect(receipt?.tickets).toHaveLength(2);
    expect(receipt?.orderItems).toHaveLength(1);
    receipt!.order.total = 0;
    receipt!.tickets.pop();
    receipt!.eventDetail!.event.title = 'changed';
    expect(database.state().orders[0].total).toBe(75.6);
    expect(database.state().tickets).toHaveLength(3);
    expect(database.state().events.find((e) => e.id === receipt!.order.eventId)?.title).not.toBe(
      'changed',
    );
  });
  it('issues tickets and updates sold count when an order is approved', async () => {
    const order = await repository.createOrder({
      eventId: 'event-caracas-music-fest',
      userId: 'user-andrea',
      buyerName: 'Comprador Test',
      buyerEmail: 'comprador@example.com',
      items: [{ ticketTypeId: 'tt-cmf-general', quantity: 2 }],
    });

    const payment = await repository.payOrder({
      orderId: order.id,
      paymentMethod: 'pago_movil',
      paymentReference: 'PM-TEST',
      result: 'approved',
    });
    const ticketType = database
      .snapshot()
      .ticketTypes.find((candidate) => candidate.id === 'tt-cmf-general');

    expect(payment.order.status).toBe('paid');
    expect(payment.tickets).toHaveLength(2);
    expect(payment.tickets.every((ticket) => ticket.holderName === 'Comprador Test')).toBe(true);
    expect(ticketType?.quantitySold).toBe(86);
  });

  it('rejects orders that exceed available inventory', async () => {
    await expect(
      repository.createOrder({
        eventId: 'event-caracas-music-fest',
        userId: 'user-andrea',
        items: [{ ticketTypeId: 'tt-cmf-general', quantity: 2000 }],
      }),
    ).rejects.toThrow('No quedan suficientes entradas');
  });
  const eventId = 'event-caracas-music-fest';
  const organizerId = 'org-producciones-avila';
  const item = { ticketTypeId: 'tt-cmf-general', quantity: 1 };
  const input = { eventId, userId: 'user-andrea', items: [item] };
  const pay = (orderId: string) =>
    repository.payOrder({ orderId, paymentMethod: 'zelle', result: 'approved' });
  function lastSeat() {
    database.update((state) => {
      const type = state.ticketTypes.find((t) => t.id === item.ticketTypeId)!;
      type.quantityTotal = type.quantitySold + 1;
    });
  }
  it('returns the original ticket for concurrent retries', async () => {
    const order = await repository.createOrder(input);
    const [a, b] = await Promise.all([pay(order.id), pay(order.id)]);
    expect(b.tickets).toEqual(a.tickets);
    expect(database.snapshot().tickets.filter((t) => t.orderId === order.id)).toHaveLength(1);
  });
  it('sells the last seat only once even with two pending orders', async () => {
    lastSeat();
    const orders = await Promise.all([
      repository.createOrder(input),
      repository.createOrder(input),
    ]);
    const results = await Promise.allSettled(orders.map((o) => pay(o.id)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(database.snapshot().orders.filter((o) => o.status === 'pending')).toHaveLength(1);
  });
  it('rechecks availability before manual approval', async () => {
    lastSeat();
    const manual = await repository.createOrder(input);
    await repository.payOrder({
      orderId: manual.id,
      paymentMethod: 'manual',
      result: 'manual_review',
    });
    await pay((await repository.createOrder(input)).id);
    await expect(
      TestBed.inject(OrganizerRepository).approveManualReviewOrder(organizerId, eventId, manual.id),
    ).rejects.toThrow('No quedan suficientes');
    expect(database.snapshot().orders.find((o) => o.id === manual.id)?.status).toBe(
      'manual_review',
    );
  });
  it('settles a burst of 40 payments and retries without overselling five tickets', async () => {
    database.update((state) => {
      const type = state.ticketTypes.find((t) => t.id === item.ticketTypeId)!;
      type.quantityTotal = type.quantitySold + 5;
    });
    const before = database.snapshot();
    const orders = await Promise.all(
      Array.from({ length: 40 }, (_, index) =>
        repository.createOrder({ ...input, userId: index % 2 ? 'user-lucia' : input.userId }),
      ),
    );
    const results = await Promise.allSettled(orders.flatMap((o) => [pay(o.id), pay(o.id)]));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(10);
    const issued = database.state().tickets.slice(before.tickets.length);
    expect(issued).toHaveLength(5);
    expect(new Set(issued.map((t) => t.orderId)).size).toBe(5);
    expect(new Set(issued.map((t) => t.qrCode)).size).toBe(5);
    const type = database.state().ticketTypes.find((t) => t.id === item.ticketTypeId)!;
    expect(type.quantityTotal).toBe(type.quantitySold);
    await expect(repository.createOrder(input)).rejects.toThrow('No quedan suficientes');
  });
  it.each(['approved', 'manual_review'] as const)(
    'rejects %s when a hold expires during processing',
    async (result) => {
      const id = 'event-noches-stand-up',
        type = 'tt-standup-platea';
      const holdId = 'hold-test';
      database.update((state) => {
        state.seatHolds = [
          {
            id: holdId,
            eventId: id,
            userId: input.userId,
            seats: { [type]: ['B1'] },
            expires: Date.now() + 600000,
          },
        ];
      });
      const order = await repository.createOrder({
        ...input,
        eventId: id,
        holdId,
        items: [{ ticketTypeId: type, quantity: 1, seats: ['B1'] }],
      });
      const payment = repository.payOrder({ orderId: order.id, paymentMethod: 'zelle', result });
      database.update((state) => {
        state.seatHolds![0].expires = Date.now() - 1;
      });
      const before = database.snapshot();
      await expect(payment).rejects.toThrow('reserva venció');
      expect(database.state()).toEqual(before);
    },
  );
  it('preserves a newer reservation when a paid request is replayed in the same tab', async () => {
    const eventId = 'event-noches-stand-up',
      type = 'tt-standup-platea';
    const reserve = (seat: string) =>
      database.update((state) => {
        state.seatHolds = [
          {
            id: 'same-tab',
            eventId,
            userId: input.userId,
            seats: { [type]: [seat] },
            expires: Date.now() + 600000,
          },
        ];
      });
    reserve('B1');
    const order = await repository.createOrder({
      ...input,
      eventId,
      holdId: 'same-tab',
      items: [{ ticketTypeId: type, quantity: 1, seats: ['B1'] }],
    });
    const paid = await pay(order.id);
    const newer = reserve('B2');
    expect(await pay(order.id)).toEqual(paid);
    expect(database.state().seatHolds).toEqual(newer.seatHolds);
  });
  it('rejects malformed selections', async () => {
    await Promise.all(
      [[], [item, item], [{ ...item, quantity: -1 }], [{ ...item, quantity: 0.5 }]].map((items) =>
        expect(repository.createOrder({ ...input, items })).rejects.toThrow(),
      ),
    );
  });
  it('prevents checkout after the event starts and retains past ticket details', async () => {
    const events = TestBed.inject(EventsRepository);
    expect(
      (await events.listEvents()).every((d) => Date.parse(d.event.startsAt) > Date.now()),
    ).toBe(true);
    const order = await repository.createOrder(input);
    database.update((s) => {
      s.events.find((e) => e.id === eventId)!.startsAt = '2020-01-01T00:00:00Z';
    });
    await expect(pay(order.id)).rejects.toThrow('venta');
    expect(await events.getEventBySlug('caracas-music-fest')).toBeNull();
    expect(await events.getEventById(eventId)).toBeTruthy();
  });
  it('keeps sale prices when repricing ticket types and rejects a second currency', async () => {
    const org = TestBed.inject(OrganizerRepository);
    const type = database.snapshot().ticketTypes.find((t) => t.id === item.ticketTypeId)!;
    await expect(
      org.createTicketType(organizerId, eventId, { ...type, currency: 'VES' }),
    ).rejects.toThrow('misma moneda');
    const detail = await org.updateTicketType(organizerId, eventId, type.id, {
      ...type,
      price: 999,
    });
    expect(detail?.ticketTypes.find((t) => t.id === type.id)?.paidRevenue).toBe(70);
  });
  it('uses Caracas time across UTC midnight', () => {
    expect(formatDateEsVe('2027-01-02T02:00:00Z', { hour: '2-digit', hourCycle: 'h23' })).toBe(
      '22',
    );
  });
});
