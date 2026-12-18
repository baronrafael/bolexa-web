import { TestBed } from '@angular/core/testing';
import { createInitialMockDatabase } from '../../data-access/mock/mock-data';
import { eventCalendar, EventPlan } from './event-plan';
function festival() {
  const db = createInitialMockDatabase();
  const event = db.events.find((e) => e.id === 'event-caracas-music-fest')!;
  event.startsAt = '2099-01-04T20:30:00-04:00';
  event.endsAt = '2099-01-05T01:00:00-04:00';
  return {
    event,
    venue: db.venues.find((v) => v.id === event.venueId)!,
    organizer: db.organizers.find((o) => o.id === event.organizerId)!,
    ticketTypes: db.ticketTypes,
  };
}
it('exports the exact instant across midnight without guessing an end time', () => {
  const detail = festival();
  const content = eventCalendar(detail)!;
  expect(content).toContain('DTSTART:20990105T003000Z\r\nDTEND:20990105T050000Z');
  delete detail.event.endsAt;
  expect(eventCalendar(detail)).not.toContain('DTEND');
});
it('folds UTF-8 without splitting characters and prevents injected calendar fields', () => {
  const detail = festival();
  detail.event.title = '🎵'.repeat(35) + ', música; en vivo\r\nATTENDEE:otro';
  const content = eventCalendar(detail)!;
  for (const line of content.split('\r\n'))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(content.replaceAll('\r\n ', '')).toContain(
    '🎵'.repeat(35) + '\\, música\\; en vivo\\nATTENDEE:otro',
  );
});
it('omits calendar actions for cancelled, invalid or past events', () => {
  const detail = festival();
  expect(eventCalendar(detail, new Date(detail.event.startsAt))).toBeNull();
  detail.event.status = 'cancelled';
  expect(eventCalendar(detail)).toBeNull();
  detail.event.status = 'published';
  detail.event.endsAt = 'invalid';
  expect(eventCalendar(detail)).toBeNull();
});
it('renders a downloadable calendar and a route to the actual venue', () => {
  const fixture = TestBed.createComponent(EventPlan);
  const detail = festival();
  fixture.componentRef.setInput('detail', detail);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const file = root.querySelector<HTMLAnchorElement>('a[download]')!;
  expect(file.download).toBe('caracas-music-fest.ics');
  expect(file.href.startsWith('data:text/calendar')).toBe(true);
  expect(decodeURIComponent(file.href)).toContain('SUMMARY:Caracas Music Fest');
  const map = new URL(root.querySelector<HTMLAnchorElement>('a[target]')!.href);
  expect(map.searchParams.get('destination')).toContain(detail.venue.address);
});
