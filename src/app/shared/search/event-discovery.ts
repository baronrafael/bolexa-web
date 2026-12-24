import { availableQuantity } from '../../data-access/event-rules';
import { appLabels } from '../../core/content/app-labels';
import { EventDetail, TicketType } from '../../data-access/models';
import { normalizeSearch } from './normalize-search';

export function matchesEvent(detail: EventDetail, query: string): boolean {
  const { event, venue, organizer } = detail;
  const text = normalizeSearch(
    [
      event.title,
      appLabels.shared.eventCard.categories[event.category],
      event.description,
      venue.name,
      venue.city,
      organizer.name,
    ].join(' '),
  );
  return normalizeSearch(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export function lowestAvailable(types: TicketType[]) {
  return types.filter((type) => availableQuantity(type) > 0).sort((a, b) => a.price - b.price)[0];
}

export function eventCover(url: string | undefined, width: number) {
  if (!url?.startsWith('https://images.unsplash.com/')) return url;
  const image = new URL(url);
  image.searchParams.set('w', String(width));
  image.searchParams.set('auto', 'format');
  image.searchParams.set('q', '82');
  return image.href;
}

export function coverSources(url: string | undefined, widths: readonly number[]): string | null {
  if (!url?.startsWith('https://images.unsplash.com/')) return null;
  return widths.map((width) => eventCover(url, width) + ' ' + width + 'w').join(', ');
}
