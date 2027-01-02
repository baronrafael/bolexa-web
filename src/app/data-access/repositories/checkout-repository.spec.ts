import { Injector } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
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
    // Exercise unrestricted inventory and payment rules independently of the queue.
    database.update((s) => {
      s.events.find((e) => e.id === 'event-caracas-music-fest')!.requiresQueue = false;
    });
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
  const intent = {
    ...input,
    attemptId: 'purchase-1',
    quote: {
      subtotal: 35,
      fees: 2.8,
      total: 37.8,
      currency: 'USD' as const,
      unitPrices: { 'tt-cmf-general': 35 },
    },
    paymentMethod: 'pago_movil' as const,
    paymentReference: 'PM-test 123',
    result: 'approved' as const,
  };

  it('cancels a purchase when the same tab resets before payment actions load', async () => {
    const payment = repository.placeOrder({
      ...intent,
      eventId: 'event-final-temporada',
      items: [{ ticketTypeId: 'tt-final-general', quantity: 2 }],
      quote: {
        subtotal: 40,
        fees: 3.2,
        total: 43.2,
        currency: 'USD',
        unitPrices: { 'tt-final-general': 20 },
      },
    });
    const fresh = database.reset();
    await expect(payment).rejects.toThrow(/reinició/);
    expect(database.state().orders).toEqual(fresh.orders);
    expect(database.state().tickets).toEqual(fresh.tickets);
  });

  it('writes one complete checkout and replays the same purchase even without a reference', async () => {
    const card = { ...intent, paymentMethod: 'card' as const, paymentReference: undefined };
    const before = database.snapshot();
    const [one, two] = await Promise.all([
      repository.placeOrder(card),
      repository.placeOrder(card),
    ]);
    expect(one.status).toBe('paid');
    expect(two.id).toBe(one.id);
    expect(database.state().orders).toHaveLength(before.orders.length + 1);
    expect(database.state().tickets).toHaveLength(before.tickets.length + 1);
    expect(repository.previous(eventId, card.attemptId)?.id).toBe(one.id);
    expect(repository.previous(eventId, 'different')).toBeUndefined();
  });

  it.each([25, 50])(
    'requires a new quote at %i and preserves the unused queue pass',
    async (price) => {
      database.update((s) => {
        s.events.find((e) => e.id === eventId)!.requiresQueue = true;
        s.queuePasses = [
          { id: 'turn', userId: input.userId, eventId, expires: Date.now() + 60000 },
        ];
        s.ticketTypes.find((t) => t.id === item.ticketTypeId)!.price = price;
      });
      const before = database.snapshot();
      await expect(repository.placeOrder(intent)).rejects.toThrow('Cambiaron las tarifas');
      expect(database.state()).toEqual(before);
      const repriced = await repository.placeOrder({
        ...intent,
        quote: {
          ...intent.quote,
          subtotal: price,
          fees: price * 0.08,
          total: price * 1.08,
          unitPrices: { 'tt-cmf-general': price },
        },
      });
      expect(repriced.total).toEqual(price * 1.08);
      expect(database.state().queuePasses![0].orderId).toBe(repriced.id);
    },
  );

  it('checks line prices and fees even if the total is the same', async () => {
    for (const quote of [
      { ...intent.quote, unitPrices: { 'tt-cmf-general': 34 } },
      { ...intent.quote, fees: 3.1 },
    ]) {
      await expect(repository.placeOrder({ ...intent, quote })).rejects.toThrow('tarifas');
    }
    expect(database.state().orders.some((o) => o.checkoutAttempt)).toBe(false);
  });
  it('keeps a recorded but unresolved payment reference bound to its original order', async () => {
    const pending = await repository.createOrder(input);
    database.update((state) => {
      const row = state.orders.find((o) => o.id === pending.id)!;
      row.paymentMethod = intent.paymentMethod;
      row.paymentReference = intent.paymentReference;
    });
    const before = database.snapshot();
    await expect(
      repository.placeOrder({ ...intent, paymentReference: ' pm-TEST123 ' }),
    ).rejects.toThrow('referencia');
    expect(database.state()).toEqual(before);
    await expect(repository.cancelInterrupted(pending.id)).rejects.toThrow('cambió');
  });
  it('reserves references during review, allows a retry after decline and keeps distinct channels separate', async () => {
    await repository.placeOrder({ ...intent, result: 'failed' });
    const review = await repository.placeOrder({ ...intent, result: 'manual_review' });
    const before = database.snapshot();
    await expect(
      repository.placeOrder({ ...intent, attemptId: 'again', paymentReference: ' pm-TEST123 ' }),
    ).rejects.toThrow('referencia');
    expect(database.state()).toEqual(before);
    expect(
      (await repository.placeOrder({ ...intent, attemptId: 'another', paymentMethod: 'zelle' }))
        .status,
    ).toBe('paid');
    await expect(repository.cancelInterrupted(review.id)).rejects.toThrow('cambió');
  });
  it('closes an old interrupted attempt only while it has no recorded payment', async () => {
    const order = await repository.createOrder(input);
    expect(repository.previous(eventId)?.id).toBe(order.id);
    expect((await repository.placeOrder(intent)).id).toBe(order.id);
    await repository.cancelInterrupted(order.id);
    expect(repository.previous(eventId)).toBeUndefined();
    expect((await repository.getConfirmation(order.id))?.order.status).toBe('cancelled');
    await expect(pay(order.id)).rejects.toThrow();
    expect((await repository.placeOrder(intent)).status).toBe('paid');
  });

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
    TestBed.inject(MockAuth).switchRole('organizer');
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
    const second = Injector.create({
      parent: TestBed.inject(Injector),
      providers: [MockAuth, CheckoutRepository],
    });
    second.get(MockAuth).switchUser('user-lucia');
    const other = second.get(CheckoutRepository);
    const orders = await Promise.all(
      Array.from({ length: 40 }, (_, index) =>
        index % 2
          ? other.createOrder({ ...input, userId: 'user-lucia' })
          : repository.createOrder(input),
      ),
    );
    const results = await Promise.allSettled(
      orders.flatMap((o) => {
        const repo = o.userId === input.userId ? repository : other;
        const attempt = () =>
          repo.payOrder({ orderId: o.id, paymentMethod: 'zelle', result: 'approved' });
        return [attempt(), attempt()];
      }),
    );
    second.destroy();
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
  it('binds creation, payment, retries and receipts to the active buyer', async () => {
    const auth = TestBed.inject(MockAuth);
    await expect(repository.createOrder({ ...input, userId: 'user-lucia' })).rejects.toThrow(
      'cuenta',
    );
    const order = await repository.createOrder(input);
    const pending = pay(order.id);
    auth.switchUser('user-lucia');
    await expect(pending).rejects.toThrow('cuenta');
    await expect(pay(order.id)).rejects.toThrow('Orden');
    expect(await repository.getConfirmation(order.id)).toBeNull();
    auth.switchUser(input.userId);
    await pay(order.id);
    auth.switchRole('organizer');
    await expect(pay(order.id)).rejects.toThrow('cuenta');
    await expect(
      repository.createOrder({ ...input, userId: auth.currentUser().id }),
    ).rejects.toThrow('cuenta');
  });

  const seated = {
    ...input,
    eventId: 'event-noches-stand-up',
    items: [{ ticketTypeId: 'tt-standup-platea', quantity: 1, seats: ['B1'] }],
  };
  const hold = {
    id: 'hold',
    userId: input.userId,
    eventId: seated.eventId,
    seats: { 'tt-standup-platea': ['B1'] },
    expires: Date.now() + 600000,
  };
  it('requires the exact active seat reservation and rejects an unrelated one on general admission', async () => {
    database.update((s) => {
      s.seatHolds = [hold];
    });
    const before = database.snapshot();
    await Promise.all(
      [seated, { ...seated, holdId: 'other' }, { ...input, holdId: hold.id }].map((data) =>
        expect(repository.createOrder(data)).rejects.toThrow('reserva'),
      ),
    );
    expect(database.state()).toEqual(before);
    TestBed.inject(MockAuth).switchUser('user-lucia');
    await expect(
      repository.createOrder({ ...seated, userId: 'user-lucia', holdId: hold.id }),
    ).rejects.toThrow('reserva');
  });

  it('separates an expired seat from an unresolved payment and protects its reference', async () => {
    database.update((s) => {
      s.seatHolds = [hold];
    });
    const order = await repository.createOrder({ ...seated, holdId: hold.id });
    await repository.payOrder({
      orderId: order.id,
      paymentMethod: 'zelle',
      paymentReference: 'SEAT-1',
      result: 'manual_review',
    });
    const auth = TestBed.inject(MockAuth);
    auth.switchRole('organizer');
    const org = TestBed.inject(OrganizerRepository);
    const args = [organizerId, seated.eventId, order.id] as const;
    database.update((s) => {
      s.orders.find((o) => o.id === order.id)!.holdExpires = Date.now() - 1;
    });
    const late = await org.approveManualReviewOrder(...args);
    expect(late?.applied).toBe(false);
    expect(late?.order).toMatchObject({ status: 'expired', paymentCheckPending: true });
    expect(late?.tickets).toHaveLength(0);
    expect(database.state().seatHolds).toHaveLength(0);
    expect((await org.rejectManualReviewOrder(...args))?.applied).toBe(false);
    auth.switchRole('consumer');
    database.update((s) => {
      s.seatHolds = [{ ...hold, id: 'new', expires: Date.now() + 60000 }];
    });
    const next = await repository.createOrder({ ...seated, holdId: 'new' });
    await expect(
      repository.payOrder({
        orderId: next.id,
        paymentMethod: 'zelle',
        paymentReference: 'seat-1',
        result: 'approved',
      }),
    ).rejects.toThrow('referencia');
    auth.switchRole('organizer');
    expect((await org.closeExpiredReview(...args))?.order.status).toBe('cancelled');
    expect((await org.closeExpiredReview(...args))?.applied).toBe(false);
    expect(database.state().seatHolds?.[0].id).toBe('new');
  });

  it('requires the organizer and a still valid seat reservation even at manual approval', async () => {
    database.update((s) => {
      s.seatHolds = [hold];
    });
    const order = await repository.createOrder({ ...seated, holdId: hold.id });
    await repository.payOrder({
      orderId: order.id,
      paymentMethod: 'manual',
      result: 'manual_review',
    });
    const approve = () =>
      TestBed.inject(OrganizerRepository).approveManualReviewOrder(
        organizerId,
        seated.eventId,
        order.id,
      );
    expect(await approve()).toBeNull();
    TestBed.inject(MockAuth).switchRole('organizer');
    database.update((s) => {
      s.seatHolds![0].expires = Date.now() - 1;
    });
    const before = database.snapshot();
    await expect(approve()).rejects.toThrow('reserva');
    expect(database.state()).toEqual(before);
  });

  it('enforces queue admission by event, buyer, deadline and order, including concurrent attempts', async () => {
    const pass = { id: 'turn', userId: input.userId, eventId, expires: Date.now() + 60000 };
    database.update((s) => {
      s.events.find((e) => e.id === eventId)!.requiresQueue = true;
      s.queuePasses = [
        { ...pass, id: 'wrong', userId: 'user-lucia' },
        { ...pass, id: 'other', eventId: seated.eventId },
        { ...pass, id: 'old', expires: Date.now() - 1 },
      ];
    });
    await expect(repository.createOrder(input)).rejects.toThrow('turno');
    database.update((s) => {
      s.queuePasses!.push(pass);
    });
    const attempts = await Promise.allSettled([
      repository.createOrder(input),
      repository.createOrder(input),
    ]);
    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    const id = database.state().queuePasses!.find((p) => p.id === pass.id)!.orderId!;
    database.update((s) => {
      s.queuePasses!.find((p) => p.id === pass.id)!.expires = Date.now() - 1;
    });
    const before = database.snapshot();
    await expect(pay(id)).rejects.toThrow('turno');
    expect(database.state()).toEqual(before);
    database.update((s) => {
      s.queuePasses!.push({ ...pass, id: 'new' });
    });
    const order = await repository.createOrder(input);
    expect((await pay(order.id)).tickets).toHaveLength(1);
    await expect(repository.createOrder(input)).rejects.toThrow('turno');
  });

  it('never lets a previous pending order use a renewed reservation for the same seat', async () => {
    database.update((s) => {
      s.seatHolds = [hold];
    });
    const order = await repository.createOrder({ ...seated, holdId: hold.id });
    database.update((s) => {
      s.seatHolds![0].expires += 600000;
    });
    const before = database.snapshot();
    await expect(pay(order.id)).rejects.toThrow('reserva');
    expect(database.state()).toEqual(before);
  });

  it('preserves the exact seat and deadline through manual payment and releases it on approval', async () => {
    database.update((s) => {
      s.seatHolds = [hold];
    });
    const order = await repository.createOrder({ ...seated, holdId: hold.id });
    await repository.payOrder({
      orderId: order.id,
      paymentMethod: 'manual',
      result: 'manual_review',
    });
    const original = database.state().seatHolds![0];
    expect(original.id).not.toBe(hold.id);
    expect(original.expires).toBe(hold.expires);
    TestBed.inject(MockAuth).switchRole('organizer');
    const approved = await TestBed.inject(OrganizerRepository).approveManualReviewOrder(
      organizerId,
      seated.eventId,
      order.id,
    );
    expect(approved?.tickets.map((t) => t.seat)).toEqual(['B1']);
    expect(database.state().seatHolds).toEqual([]);
  });

  it('does not reveal a new holder or QR in a previous purchase or a payment retry', async () => {
    const order = await repository.createOrder(input);
    const [issued] = (await pay(order.id)).tickets;
    database.update((s) => {
      Object.assign(s.tickets.find((t) => t.id === issued.id)!, {
        userId: 'user-lucia',
        holderEmail: 'other@example.com',
        holderName: 'Otra persona',
        qrCode: 'NEW-QR',
      });
    });
    for (const result of [await pay(order.id), await repository.getConfirmation(order.id)]) {
      expect(result?.tickets[0]).toMatchObject({
        userId: '',
        holderEmail: '',
        holderName: '',
        qrCode: '',
      });
    }
  });

  it('rejects unsupported simulated payment states and a closed sale window without issuing', async () => {
    const order = await repository.createOrder(input);
    await expect(
      repository.payOrder({
        orderId: order.id,
        paymentMethod: 'card',
        result: 'paid' as 'approved',
      }),
    ).rejects.toThrow('inválido');
    database.update((s) => {
      s.ticketTypes.find((t) => t.id === item.ticketTypeId)!.saleEndsAt = new Date(
        Date.now() - 1,
      ).toISOString();
    });
    const before = database.snapshot();
    await expect(pay(order.id)).rejects.toThrow('disponible');
    expect(database.state()).toEqual(before);
  });

  it('denies early orders and reports the ticket sale start in Caracas time', async () => {
    const start = new Date(Date.now() + 3600000).toISOString();
    database.update((s) => {
      s.ticketTypes.find((t) => t.id === item.ticketTypeId)!.saleStartsAt = start;
    });
    const before = database.snapshot();
    await expect(repository.createOrder(input)).rejects.toThrow(formatDateEsVe(start));
    expect(database.state()).toEqual(before);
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
    const detail = await org.updateTicketType(
      organizerId,
      eventId,
      type.id,
      {
        ...type,
        price: 999,
      },
      type,
    );
    expect(detail?.ticketTypes.find((t) => t.id === type.id)?.paidRevenue).toBe(70);
  });
  it('uses Caracas time across UTC midnight', () => {
    expect(formatDateEsVe('2027-01-02T02:00:00Z', { hour: '2-digit', hourCycle: 'h23' })).toBe(
      '22',
    );
  });
});
