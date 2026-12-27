import { computed, Signal } from '@angular/core';
import { priceWithService } from '../../data-access/pricing/checkout-pricing';
import { availableQuantity } from '../../data-access/event-availability';
import { appLabels } from '../../core/content/app-labels';
import { EventDetail, TicketType } from '../../data-access/models';
import { formatDateEsVe, formatTicketPrice, normalizeSearch } from '../formatting/formatters';
import type { SearchSuggestion } from '../ui/search-input/search-input';

export function eventSuggestions(matches: Signal<EventDetail[]>, query: Signal<string>) {
  return computed<SearchSuggestion[]>(() => {
    const text = normalizeSearch(query());
    if (text.length < 2) return [];
    const titles: EventDetail[] = [],
      other: EventDetail[] = [];
    for (const detail of matches()) {
      if (normalizeSearch(detail.event.title).includes(text)) titles.push(detail);
      else if (other.length < 4) other.push(detail);
      if (titles.length === 4) break;
    }
    return [...titles, ...other].slice(0, 4).map(({ event, venue }) => ({
      key: event.slug,
      cover: event.coverImageUrl,
      label: event.title,
      description:
        formatDateEsVe(event.startsAt, { day: 'numeric', month: 'short' }) +
        ' · ' +
        venue.name +
        ' · ' +
        venue.city,
    }));
  });
}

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

export function withinBudget(type: TicketType, budget: number) {
  return type.currency === 'USD' && priceWithService(type.price) <= budget;
}

export function filterTicketTypes(types: TicketType[], budget: number, seated: boolean) {
  return types.filter(
    (type) =>
      availableQuantity(type) > 0 &&
      (!seated || !!type.seatsPerRow) &&
      (!budget || withinBudget(type, budget)),
  );
}

export function lowestAvailable(types: readonly TicketType[]) {
  let lowest: TicketType | undefined;
  for (const type of types) {
    if (availableQuantity(type) > 0 && (!lowest || type.price < lowest.price)) lowest = type;
  }
  return lowest;
}

export function eventOffer(types: readonly TicketType[]) {
  const available = types.reduce((sum, type) => sum + availableQuantity(type), 0);
  const lowest = lowestAvailable(types);
  const unavailable = !types.length
    ? 'Venta no disponible'
    : types.some((t) => t.status === 'paused' && t.quantitySold < t.quantityTotal)
      ? 'Venta pausada'
      : appLabels.shared.eventCard.soldOut;
  return {
    price: lowest ? formatTicketPrice(lowest) : null,
    availability: available
      ? available + ' ' + (available === 1 ? 'disponible' : appLabels.shared.eventCard.available)
      : unavailable,
  };
}
