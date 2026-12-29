import { appLabels } from '../../../core/content/app-labels';
import { EventCategory, EventDetail } from '../../../data-access/models';
import { lowestAvailable, withinBudget } from '../../../shared/search/event-discovery';

const themes = [
  { id: 'music', label: 'Música y fiesta', categories: ['concert', 'festival', 'party'] },
  { id: 'sport', label: 'Deportes', categories: ['sports', 'running'] },
] satisfies { id: string; label: string; categories: EventCategory[] }[];

function themeFor(category: EventCategory) {
  return themes.find((theme) => theme.categories.some((value) => value === category));
}

function affinity(source: EventDetail, candidate: EventDetail) {
  if (source.event.category === candidate.event.category) return 3;
  const theme = themeFor(source.event.category);
  if (theme && themeFor(candidate.event.category) === theme) return 2;
  return source.venue.city === candidate.venue.city ? 1 : 0;
}

export function similarEvents(current: EventDetail, events: EventDetail[]) {
  return events
    .filter((d) => d.event.id !== current.event.id && lowestAvailable(d.ticketTypes))
    .map((detail) => ({ detail, score: affinity(current, detail) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.detail);
}

function preferenceScore(detail: EventDetail, interests: ReadonlySet<EventCategory>, city: string) {
  return (city === detail.venue.city ? 5 : 0) + (interests.has(detail.event.category) ? 4 : 0);
}

export function featuredEvents(
  events: EventDetail[],
  interests: ReadonlySet<EventCategory>,
  city: string,
) {
  if (!city && !interests.size) return events.slice(0, 3);
  return events
    .map((detail) => ({
      detail,
      score: lowestAvailable(detail.ticketTypes) ? preferenceScore(detail, interests, city) : -1,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.detail);
}

export function buildCollections(
  events: EventDetail[],
  favorites: ReadonlySet<string>,
  paidQuantities: ReadonlyMap<string, number>,
  interests: ReadonlySet<EventCategory> = new Set(),
  city = '',
) {
  const saved = events.filter((d) => favorites.has(d.event.id));
  const available = events.flatMap((detail) => {
    const type = lowestAvailable(detail.ticketTypes);
    if (!type) return [];
    const sold = detail.ticketTypes.reduce(
      (total, t) => total + (paidQuantities.get(t.id) ?? 0),
      0,
    );
    return [{ detail, type, sold }];
  });
  const recommendations = available
    .flatMap((item) => {
      const { event } = item.detail;
      if (favorites.has(event.id)) return [];
      let best = 0,
        favorite = '';
      for (const source of saved) {
        const score = affinity(source, item.detail);
        if (score > best) {
          best = score;
          favorite = source.event.title;
          if (score === 3) break;
        }
      }
      const score = best + preferenceScore(item.detail, interests, city);
      if (!score) return [];
      const reason = interests.has(event.category)
        ? 'Tu interés · ' + appLabels.shared.eventCard.categories[event.category]
        : city === item.detail.venue.city
          ? 'Tu ciudad · ' + city
          : 'Por guardar ' + favorite;
      return [{ ...item, score, reason }];
    })
    .sort((a, b) => b.score - a.score);
  const popular = {
    id: 'popular',
    label: 'Más vendidos',
    items: available
      .filter((item) => item.sold > 0)
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 3),
  };
  const collections = themes.map((theme) => ({
    id: theme.id,
    label: theme.label,
    items: available.filter((item) => themeFor(item.detail.event.category) === theme),
  }));
  // A single paid event still belongs in the ranking, but a theme offers more choice.
  if (popular.items.length > 1) collections.unshift(popular);
  else collections.push(popular);
  return [
    { id: 'personal', label: 'Para ti', items: recommendations.slice(0, 3) },
    ...collections,
    {
      id: 'budget',
      label: 'Hasta US$20',
      items: available
        .filter(({ type }) => withinBudget(type, 20))
        .sort((a, b) => a.type.price - b.type.price),
    },
  ].filter((group) => group.items.length);
}
