import { createInitialMockDatabase } from '../../src/app/data-access/mock/mock-data';
import { availableQuantity, isOnSale } from '../../src/app/data-access/event-availability';
import { paidSalesByType } from '../../src/app/data-access/paid-sales';
import {
  calculateOrderTotals,
  priceWithService,
} from '../../src/app/data-access/pricing/checkout-pricing';
import { formatDateEsVe, normalizeSearch } from '../../src/app/shared/formatting/formatters';
import { appLabels } from '../../src/app/core/content/app-labels';

const origin = 'https://' + appLabels.brand.demoDomain;
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const organizer = 'org-producciones-avila';

// This module only projects the initial demo. No access to sessions, browser data or orders by ID.
function catalog() {
  const { events, ticketTypes, venues } = createInitialMockDatabase();
  return events
    .filter((e) => isOnSale(e) && slugPattern.test(e.slug))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .map((event) => {
      const venue = venues.find((v) => v.id === event.venueId)!;
      const types = ticketTypes.filter((t) => t.eventId === event.id && availableQuantity(t) > 0);
      const info = {
        evento: event.title,
        slug: event.slug,
        fecha: formatDateEsVe(event.startsAt),
        zonaHoraria: 'America/Caracas',
        lugar: venue.name,
        ciudad: venue.city,
        fila: !!event.requiresQueue,
        enlace: origin + '/events/' + event.slug + '/',
        entradas: types.map((t) => ({
          zona: t.name,
          precioConServicio: priceWithService(t.price),
          moneda: t.currency,
          numerada: !!t.seatsPerRow,
        })),
      };
      return { event, types, info };
    });
}

export function search(query = '') {
  const words = normalizeSearch(query).split(/\s+/);
  return catalog()
    .filter(({ info, event }) => {
      const text = normalizeSearch(
        [info.evento, info.lugar, info.ciudad, info.slug, event.category].join(' '),
      );
      return words.every((word) => text.includes(word));
    })
    .map(({ info }) => info);
}

export function quote(slug: string, zone: string, quantity: number) {
  const record = catalog().find(({ info }) => info.slug === slug);
  if (!record) return { error: 'Evento no disponible. Consulta buscar_eventos.' };
  const { event, types, info } = record;
  const matches = types.filter((t) => normalizeSearch(t.name) === normalizeSearch(zone));
  if (matches.length !== 1)
    return { error: 'Elige una zona disponible de este evento.', zonas: info.entradas };
  const type = matches[0];
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > availableQuantity(type))
    return { error: 'Cantidad no disponible.' };
  const { subtotal, fees, total, currency } = calculateOrderTotals([
    { quantity, unitPrice: type.price, currency: type.currency },
  ]);
  // A public event page owns queue entry and seat selection. Never synthesize a turn or hold.
  const action = info.fila
    ? 'Entrar en la fila oficial'
    : type.seatsPerRow
      ? 'Elegir las butacas en el plano'
      : 'Revisar la selección y confirmar en Bolexa';
  const link =
    info.fila || type.seatsPerRow
      ? info.enlace
      : origin +
        '/checkout/' +
        encodeURIComponent(event.id) +
        '?' +
        new URLSearchParams({ [type.id]: String(quantity) });
  return {
    evento: info.evento,
    zona: type.name,
    cantidad: quantity,
    subtotal,
    servicio: fees,
    total,
    moneda: currency,
    accion: action,
    enlace: link,
    aviso: 'Cotización de demostración. No se ha reservado, pagado ni emitido ninguna entrada.',
  };
}

export function demoSales() {
  const db = createInitialMockDatabase();
  const { quantities, revenues } = paidSalesByType(db);
  return {
    organizador: db.organizers.find((o) => o.id === organizer)!.name,
    eventos: db.events
      .filter((e) => e.organizerId === organizer && e.status === 'published')
      .map((e) => {
        const types = db.ticketTypes.filter((t) => t.eventId === e.id);
        return {
          evento: e.title,
          ordenesPagadas: db.orders.filter((o) => o.eventId === e.id && o.status === 'paid').length,
          ventas: [...new Set(types.map((t) => t.currency))].map((moneda) => {
            const group = types.filter((t) => t.currency === moneda);
            return {
              moneda,
              entradas: group.reduce((n, t) => n + (quantities.get(t.id) ?? 0), 0),
              ingresoSinServicio: Number(
                group.reduce((n, t) => n + (revenues.get(t.id) ?? 0), 0).toFixed(2),
              ),
            };
          }),
        };
      }),
  };
}
