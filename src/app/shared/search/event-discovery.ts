import { computed, Signal } from '@angular/core';
import { availableQuantity } from '../../data-access/event-availability';
import { appLabels } from '../../core/content/app-labels';
import { EventDetail, TicketType } from '../../data-access/models';
import { normalizeSearch } from './normalize-search';

export function createEventSearch(events: Signal<EventDetail[]>, query: Signal<string>) {
  // Build the index on first use, then only when the underlying catalogue changes.
  const index = computed(() =>
    events().map((detail) => ({
      detail,
      text: searchText(detail),
    })),
  );
  return computed(() => {
    const normalized = normalizeSearch(query());
    if (!normalized) return events();
    const words = normalized.split(/\s+/);
    return index()
      .filter(({ text }) => words.every((word) => text.includes(word)))
      .map(({ detail }) => detail);
  });
}

function searchText({ event, venue, organizer }: EventDetail) {
  return normalizeSearch(
    [
      event.title,
      appLabels.shared.eventCard.categories[event.category],
      event.description,
      venue.name,
      venue.city,
      organizer.name,
    ].join(' '),
  );
}

export function lowestAvailable(types: readonly TicketType[]) {
  let lowest: TicketType | undefined;
  for (const type of types) {
    if (availableQuantity(type) > 0 && (!lowest || type.price < lowest.price)) lowest = type;
  }
  return lowest;
}
