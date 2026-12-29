import { TestBed } from '@angular/core/testing';
import { MockDatabase } from '../mock/mock-database';
import { EventsRepository } from './events-repository';
import { OrganizerRepository } from './organizer-repository';

it('counts paid tickets in the catalog without treating occupied capacity or pending orders as sales', async () => {
  localStorage.clear();
  const db = TestBed.inject(MockDatabase);
  const catalog = TestBed.inject(EventsRepository);
  const organizer = TestBed.inject(OrganizerRepository);
  const organizerId = db.state().events[0].organizerId;
  const sold = () => [...catalog.paidQuantities().values()].reduce((total, n) => total + n, 0);
  expect(sold()).toBe(3);
  expect((await organizer.getDashboard(organizerId)).ticketsSold).toBe(sold());
  db.update((state) => {
    state.orders[0].status = 'pending';
    state.orders[1].status = 'failed';
  });
  expect(sold()).toBe(0);
  expect((await organizer.getDashboard(organizerId)).ticketsSold).toBe(sold());
  db.update((state) => {
    state.orders[0].status = 'paid';
  });
  expect(sold()).toBe(2);
  expect((await organizer.getDashboard(organizerId)).ticketsSold).toBe(sold());
});

it('isolates catalog results without copying unrelated orders and tickets', async () => {
  localStorage.clear();
  const db = TestBed.inject(MockDatabase);
  const catalog = TestBed.inject(EventsRepository);
  const snapshot = vi.spyOn(db, 'snapshot');
  const [detail] = await catalog.listEvents();
  const original = structuredClone(detail);
  detail.event.title = 'changed';
  detail.ticketTypes.length = 0;
  expect(await catalog.getEventById(original.event.id)).toEqual(original);
  expect(snapshot).not.toHaveBeenCalled();
});
