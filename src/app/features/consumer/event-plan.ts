import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EventDetail, Venue } from '../../data-access/models';

export function venueLocation(venue: Venue) {
  return [venue.name, venue.address, venue.city, venue.country].filter(Boolean).join(', ');
}

export function directionsUrl(venue: Venue) {
  return (
    'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(venueLocation(venue))
  );
}

export function calendarUrl(detail: EventDetail) {
  const content = eventCalendar(detail);
  return content ? 'data:text/calendar;charset=utf-8,' + encodeURIComponent(content) : null;
}

function escapeText(value: string) {
  return value.replace(/([\\,;])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');
}

// iCalendar folds at 75 octets, including the space on continuation lines.
function fold(line: string) {
  const encoder = new TextEncoder();
  let result = '',
    size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 75) {
      result += '\r\n ';
      size = 1;
    }
    result += character;
    size += bytes;
  }
  return result;
}

function timestamp(date: Date) {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

export function eventCalendar({ event, venue }: EventDetail, now = new Date()) {
  const start = new Date(event.startsAt);
  const end = event.endsAt ? new Date(event.endsAt) : null;
  if (!(start > now) || (end && !(end > start)) || event.status !== 'published') return null;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bolexa//Eventos//ES',
    'BEGIN:VEVENT',
    'UID:' + escapeText(event.id) + '@bolexa',
    'DTSTAMP:' + timestamp(now),
    'DTSTART:' + timestamp(start),
    ...(end ? ['DTEND:' + timestamp(end)] : []),
    'SUMMARY:' + escapeText(event.title),
    'LOCATION:' + escapeText(venueLocation(venue)),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}

@Component({
  selector: 'app-event-plan',
  templateUrl: './event-plan.html',
  styleUrl: './event-plan.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventPlan {
  readonly detail = input.required<EventDetail>();
  readonly actionsOnly = input(false);
  protected readonly directions = computed(() => directionsUrl(this.detail().venue));
  protected readonly calendar = computed(() => calendarUrl(this.detail()));
}
