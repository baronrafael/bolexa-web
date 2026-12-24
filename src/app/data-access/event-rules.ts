import type { TicketType } from './models';
import { validSeats } from './seating';
import type {
  SaveTicketTypeInput,
  SaveOrganizerEventInput,
} from './repositories/organizer-repository';
export type TicketDraft = SaveTicketTypeInput & {
  id?: string;
  quantitySold: number;
  seatsPerRow?: number;
  soldSeats?: string[];
};

export function availableQuantity(
  type: Pick<TicketType, 'quantityTotal' | 'quantitySold' | 'status'>,
): number {
  return type.status === 'active' ? Math.max(0, type.quantityTotal - type.quantitySold) : 0;
}

export function validCover(value: string) {
  if (!value.trim()) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validPrice(value: number) {
  return (
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isSafeInteger(Math.round(value * 100)) &&
    Math.round(value * 100) / 100 === value
  );
}

export function validSeatWidth(width: number | undefined): boolean {
  return width !== undefined && Number.isSafeInteger(width) && width >= 1 && width <= 24;
}

export function inventoryError(types: TicketDraft[], capacity?: number): string {
  const names = new Set<string>();
  for (const [index, type] of types.entries()) {
    const name = type.name.trim().toLocaleLowerCase('es');
    const prefix = 'Entrada ' + (index + 1) + ' · ';
    if (type.seatsPerRow !== undefined && !validSeatWidth(type.seatsPerRow))
      return prefix + 'Usa entre 1 y 24 butacas por fila.';
    if (
      type.seatsPerRow &&
      type.quantitySold &&
      (type.soldSeats?.length !== type.quantitySold ||
        !validSeats({ ...type, soldSeats: [] }, type.soldSeats, type.quantitySold))
    )
      return prefix + 'Hay butacas vendidas fuera de la distribución.';
    if (!name) return prefix + 'Escribe el nombre.';
    if (names.has(name)) return prefix + 'Elige un nombre diferente para cada tipo.';
    names.add(name);
    if (type.currency !== types[0].currency)
      return 'Usa la misma moneda para todas las entradas del evento.';
    if (!validPrice(type.price))
      return prefix + 'Indica un precio desde 0 con un máximo de dos decimales.';
    if (!Number.isSafeInteger(type.quantityTotal) || type.quantityTotal < 1)
      return prefix + 'Indica una cantidad entera mayor que cero.';
    if (type.quantityTotal < type.quantitySold)
      return prefix + 'Ya hay ' + type.quantitySold + ' cupos ocupados. Aumenta la cantidad.';
  }
  const total = types.reduce((n, t) => n + t.quantityTotal, 0);
  if (!Number.isSafeInteger(total)) return 'Reduce la cantidad total de entradas.';
  if (capacity != null && total > capacity)
    return (
      'El aforo es de ' +
      capacity +
      ' personas. Reduce el total en ' +
      (total - capacity) +
      ' cupos.'
    );
  return '';
}

export function eventErrors(
  input: SaveOrganizerEventInput,
  types: TicketDraft[],
  capacity?: number,
  alreadyPublished = false,
) {
  const publish = input.status === 'published';
  const start = Date.parse(input.startsAt);
  const end = input.endsAt ? Date.parse(input.endsAt) : null;
  const inventory = inventoryError(types, capacity);
  return {
    title: !input.title.trim() ? 'Escribe un título para el evento.' : '',
    description:
      publish && !input.description.trim() ? 'Describe el evento antes de publicarlo.' : '',
    venueId: !input.venueId ? 'Selecciona un lugar.' : '',
    startsAt: !Number.isFinite(start)
      ? 'Elige la fecha y la hora de inicio.'
      : publish && start <= Date.now()
        ? 'Elige una fecha futura para publicar.'
        : '',
    endsAt:
      end !== null && (!Number.isFinite(end) || end <= start)
        ? 'El cierre debe ser posterior al inicio.'
        : '',
    coverImageUrl: validCover(input.coverImageUrl ?? '')
      ? ''
      : 'Usa un enlace HTTPS sin credenciales.',
    tickets:
      inventory ||
      (input.showZoneMap && types.length < 2
        ? 'Agrega al menos dos zonas o desactiva el plano.'
        : '') ||
      (publish && !alreadyPublished && !types.some((type) => availableQuantity(type) > 0)
        ? 'Agrega al menos una entrada activa con cupos disponibles para publicar.'
        : ''),
  };
}
