import { availableQuantity } from './event-availability';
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

export type TicketFieldErrors = Partial<
  Record<'name' | 'price' | 'quantityTotal' | 'seatsPerRow', string>
>;

export function ticketFieldErrors(types: TicketDraft[]): TicketFieldErrors[] {
  const names = new Set<string>();
  return types.map((type) => {
    const errors: TicketFieldErrors = {};
    const name = type.name.trim().toLocaleLowerCase('es');
    if (!name) errors.name = 'Escribe el nombre.';
    else if (names.has(name)) errors.name = 'Elige un nombre diferente para cada tipo.';
    names.add(name);
    if (!validPrice(type.price))
      errors.price = 'Indica un precio desde 0 con un máximo de dos decimales.';
    if (!Number.isSafeInteger(type.quantityTotal) || type.quantityTotal < 1)
      errors.quantityTotal = 'Indica una cantidad entera mayor que cero.';
    else if (type.quantityTotal < type.quantitySold)
      errors.quantityTotal =
        'Ya hay ' + type.quantitySold + ' cupos ocupados. Aumenta la cantidad.';
    if (type.seatsPerRow !== undefined && !validSeatWidth(type.seatsPerRow))
      errors.seatsPerRow = 'Usa entre 1 y 24 butacas por fila.';
    else if (
      type.seatsPerRow &&
      type.quantitySold &&
      !errors.quantityTotal &&
      (type.soldSeats?.length !== type.quantitySold ||
        !validSeats({ ...type, soldSeats: [] }, type.soldSeats, type.quantitySold))
    )
      errors.seatsPerRow = 'Hay butacas vendidas fuera de la distribución.';
    return errors;
  });
}

export function inventoryError(
  types: TicketDraft[],
  capacity?: number,
  fields = ticketFieldErrors(types),
): string {
  for (const [index, errors] of fields.entries()) {
    const message = Object.values(errors)[0];
    if (message) return 'Entrada ' + (index + 1) + ' · ' + message;
  }
  if (types.some((type) => type.currency !== types[0].currency))
    return 'Usa la misma moneda para todas las entradas del evento.';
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
  fields = ticketFieldErrors(types),
) {
  const publish = input.status === 'published';
  const start = Date.parse(input.startsAt);
  const end = input.endsAt ? Date.parse(input.endsAt) : null;
  const inventory = inventoryError(types, capacity, fields);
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
