import { TestBed } from '@angular/core/testing';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { QueueRepository } from './queue-repository';
import { createPendingOrder, applyDemoPayment, fulfillOrder } from './order-fulfillment';

describe('QueueRepository', () => {
  const eventId = 'event-caracas-music-fest';
  const userId = 'user-andrea';
  const input = { eventId, userId, items: [{ ticketTypeId: 'tt-cmf-general', quantity: 1 }] };
  let db: MockDatabase;
  let queue: QueueRepository;
  let auth: MockAuth;
  let now: number;
  const status = () => queue.status(eventId, now);
  const join = () => queue.act(eventId, 'join');
  const claim = () => queue.act(eventId, 'claim');
  const ready = async () => {
    await join();
    now = db.state().queueEntries![0].readyAt;
  };
  beforeEach(() => {
    localStorage.clear();
    db = TestBed.inject(MockDatabase);
    db.reset();
    auth = TestBed.inject(MockAuth);
    queue = TestBed.inject(QueueRepository);
    now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('keeps a single place, advances at exact boundaries and never extends a turn', async () => {
    expect(status().phase).toBe('welcome');
    await Promise.all([join(), join()]);
    expect(db.state().queueEntries).toHaveLength(1);
    const entry = db.state().queueEntries![0];
    expect(status()).toEqual({ phase: 'lobby', until: now + 10000 });
    now = entry.opensAt;
    expect(status()).toMatchObject({ phase: 'line', position: 13 });
    now = entry.readyAt - 1;
    expect(status()).toMatchObject({ phase: 'line', position: 2 });
    await claim();
    expect(() => createPendingOrder(db.snapshot(), userId, input)).toThrow('turno');
    now++;
    expect(status()).toEqual({ phase: 'ready', until: now + 120000 });
    await Promise.all([claim(), claim()]);
    const expires = now + 600000;
    now += 10000;
    await join();
    await claim();
    expect(status()).toEqual({ phase: 'shopping', until: expires });
    expect(db.state().queuePasses).toHaveLength(1);
    now = expires;
    expect(status().phase).toBe('expired');
    expect(() => createPendingOrder(db.snapshot(), userId, input)).toThrow('turno');
    await join();
    expect(status().phase).toBe('lobby');
    expect(db.state().queuePasses).toEqual([]);
  });

  it('shares opening time but not admission between buyers and never admits another role', async () => {
    await join();
    auth.switchUser('user-lucia');
    await join();
    const [first, next] = db.state().queueEntries!;
    expect(next.opensAt).toBe(first.opensAt);
    expect(next.readyAt).toBeGreaterThan(first.readyAt);
    now = first.readyAt;
    await claim();
    expect(status().phase).toBe('line');
    auth.switchUser(userId);
    await claim();
    expect(status().phase).toBe('shopping');
    auth.switchUser('user-lucia');
    expect(status().phase).toBe('line');
    auth.switchRole('scanner');
    await expect(join()).rejects.toThrow('comprador');
    expect(db.state().queuePasses).toHaveLength(1);
  });

  it('rechecks availability and time inside the claim transaction', async () => {
    await ready();
    db.update((s) => {
      for (const t of s.ticketTypes) if (t.eventId === eventId) t.status = 'paused';
    });
    await claim();
    expect(status().phase).toBe('paused');
    db.update((s) => {
      for (const t of s.ticketTypes) if (t.eventId === eventId) t.status = 'active';
    });
    now += 120000;
    await claim();
    expect(status().phase).toBe('expired');
    expect(db.state().queuePasses ?? []).toHaveLength(0);
    await queue.act('event-final-temporada', 'join');
    expect(db.state().queueEntries).toHaveLength(1);
  });

  it('recovers an interrupted checkout without authorizing a late payment or extending the window', async () => {
    await ready();
    await claim();
    const original = status();
    db.update((s) => {
      createPendingOrder(s, userId, input);
    });
    const order = db.state().orders.at(-1)!;
    now = Date.parse(order.createdAt);
    await queue.act(eventId, 'cancelPending');
    expect(status().phase).toBe('processing');
    now = Date.parse(order.createdAt) + 10000;
    expect(status().phase).toBe('interrupted');
    await queue.act(eventId, 'cancelPending');
    expect(status()).toEqual(original);
    const snapshot = db.snapshot();
    expect(() => fulfillOrder(snapshot, snapshot.orders.at(-1)!)).toThrow('cerrada');
  });

  it('retries a declined order once per grant and keeps review linked to the original order', async () => {
    await ready();
    await claim();
    const first = db.state().queuePasses![0];
    db.update((s) => {
      const order = createPendingOrder(s, userId, input);
      applyDemoPayment(s, userId, {
        orderId: order.id,
        result: 'failed',
        paymentMethod: 'pago_movil',
        paymentReference: 'TEST-01',
      });
    });
    const replacement = db.state().queuePasses![0];
    expect(replacement.expires).toEqual(first.expires);
    expect(replacement.id).not.toEqual(first.id);
    db.update((s) => {
      const order = createPendingOrder(s, userId, input);
      applyDemoPayment(s, userId, {
        orderId: order.id,
        result: 'manual_review',
        paymentMethod: 'pago_movil',
        paymentReference: 'TEST-02',
      });
    });
    expect(status().phase).toBe('used');
    await join();
    expect(status().phase).toBe('lobby');
    expect(() => createPendingOrder(db.snapshot(), userId, input)).toThrow('turno');
    db.update((s) => {
      expect(fulfillOrder(s, s.orders.at(-1)!)).toHaveLength(1);
    });
    expect(status().phase).toBe('lobby');
  });
});
