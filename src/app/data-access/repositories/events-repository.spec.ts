import { TestBed } from '@angular/core/testing';
import { MockDatabase } from '../mock/mock-database';
import { EventsRepository } from './events-repository';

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
