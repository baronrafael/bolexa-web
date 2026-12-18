import { appLabels } from '../../../core/content/app-labels';
import { EventCategory, EventDetail } from '../../../data-access/models';
import { lowestAvailable } from '../../../shared/search/event-discovery';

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

export function buildCollections(
  events: EventDetail[],
  favorites: ReadonlySet<string>,
  interests: ReadonlySet<EventCategory> = new Set(),
) {
  const saved = events.filter((d) => favorites.has(d.event.id));
  const available = events.flatMap((detail) => {
    const type = lowestAvailable(detail.ticketTypes);
    if (!type) return [];
    const sold = detail.ticketTypes.reduce((total, t) => total + t.quantitySold, 0);
    return [{ detail, type, sold }];
  });
  const recommendations = available
    .flatMap((item) => {
      const { event } = item.detail;
      if (favorites.has(event.id)) return [];
      if (interests.has(event.category))
        return [
          {
            ...item,
            score: 4,
            reason: 'Tu interés · ' + appLabels.shared.eventCard.categories[event.category],
          },
        ];
      const best = saved
        .map((source) => ({ source, score: affinity(source, item.detail) }))
        .sort((a, b) => b.score - a.score)[0];
      if (!best?.score) return [];
      return [{ ...item, score: best.score, reason: 'Por guardar ' + best.source.event.title }];
    })
    .sort((a, b) => b.score - a.score);
  return [
    { id: 'personal', label: 'Para ti', items: recommendations.slice(0, 3) },
    {
      id: 'popular',
      label: 'Más vendidos',
      items: available
        .filter((item) => item.sold > 0)
        .sort((a, b) => b.sold - a.sold)
        .slice(0, 3),
    },
    ...themes.map((theme) => ({
      id: theme.id,
      label: theme.label,
      items: available.filter((item) => themeFor(item.detail.event.category) === theme),
    })),
    {
      id: 'budget',
      label: 'Hasta US$20',
      items: available
        .filter(({ type }) => type.currency === 'USD' && type.price <= 20)
        .sort((a, b) => a.type.price - b.type.price),
    },
  ].filter((group) => group.items.length);
}
