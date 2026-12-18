import { EventCategory, EventDetail } from '../../../data-access/models';
import { lowestAvailable } from '../../../shared/search/event-discovery';

const themes = [
  { id: 'music', label: 'Música y fiesta', categories: ['concert', 'festival', 'party'] },
  { id: 'sport', label: 'Deportes', categories: ['sports', 'running'] },
] satisfies { id: string; label: string; categories: EventCategory[] }[];

function themeFor(category: EventCategory) {
  return themes.find((theme) => theme.categories.some((value) => value === category));
}

export function buildCollections(events: EventDetail[], favorites: ReadonlySet<string>) {
  const saved = events.filter((d) => favorites.has(d.event.id));
  const available = events.flatMap((detail) => {
    const type = lowestAvailable(detail.ticketTypes);
    if (!type) return [];
    const sold = detail.ticketTypes.reduce((total, t) => total + t.quantitySold, 0);
    return [{ detail, type, sold }];
  });
  const recommendations = available
    .flatMap((item) => {
      const { event, venue } = item.detail;
      if (favorites.has(event.id)) return [];
      const theme = themeFor(event.category);
      const match =
        saved.find((d) => d.event.category === event.category) ??
        saved.find((d) => theme && themeFor(d.event.category) === theme) ??
        saved.find((d) => d.venue.city === venue.city);
      if (!match) return [];
      const score =
        match.event.category === event.category
          ? 3
          : theme && themeFor(match.event.category) === theme
            ? 2
            : 1;
      return [{ ...item, score, reason: 'Por guardar ' + match.event.title }];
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
