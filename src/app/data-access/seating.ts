import type { TicketType } from './models';

export type Seats = Partial<Record<string, string[]>>;

export function rowName(index: number): string {
  let label = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    label = String.fromCharCode(65 + ((n - 1) % 26)) + label;
  return label;
}
export function seatPosition(code: string) {
  const match = /^([A-Z]+)([1-9]\d*)$/.exec(code);
  if (!match) return null;
  let row = 0;
  for (const letter of match[1]) row = row * 26 + letter.charCodeAt(0) - 64;
  return { row: row - 1, number: Number(match[2]) };
}
export function validSeats(
  type: Pick<TicketType, 'soldSeats' | 'seatsPerRow' | 'quantityTotal'>,
  seats: string[],
  quantity: number,
) {
  const width = type.seatsPerRow;
  if (!width) return seats.length === 0;
  if (seats.length !== quantity || new Set(seats).size !== quantity) return false;
  const taken = new Set(type.soldSeats);
  return seats.every((code) => {
    const seat = seatPosition(code);
    if (!seat || taken.has(code)) return false;
    return seat.number <= width && seat.row * width + seat.number <= type.quantityTotal;
  });
}
export function seatLabel(name: string, seats?: string[]) {
  return seats?.length ? name + ' · ' + seats.join(', ') : name;
}

// Prefer the centre and the rows nearest the stage. Never split a group.
export function bestBlock(
  total: number,
  width: number,
  blocked: ReadonlySet<string>,
  size: number,
) {
  if (!Number.isInteger(size) || size < 1 || size > width || width < 1 || width > 24) return null;
  let best: { row: number; codes: string[]; score: number } | null = null;
  for (let row = 0; row * width < total && (!best || row <= best.score); row++) {
    const length = Math.min(width, total - row * width);
    for (let start = 1; start + size - 1 <= length; start++) {
      const score = row + Math.abs(2 * start + size - 1 - length - 1) / 2;
      if (best && score >= best.score) continue;
      const codes = Array.from({ length: size }, (_, i) => rowName(row) + (start + i));
      if (!codes.some((code) => blocked.has(code))) best = { row, codes, score };
    }
  }
  return best;
}

/** One source of seat codes and availability for the full plan and the paged editor. */
export function seatRows(
  type: Pick<TicketType, 'quantityTotal' | 'seatsPerRow' | 'soldSeats'>,
  blocked: readonly string[],
  start = 0,
  limit = Infinity,
) {
  const width = type.seatsPerRow ?? 1,
    taken = new Set(type.soldSeats),
    held = new Set(blocked);
  return Array.from(
    { length: Math.min(limit, Math.ceil(type.quantityTotal / width) - start) },
    (_, offset) => {
      const index = start + offset,
        label = rowName(index);
      return {
        label,
        seats: Array.from(
          { length: Math.min(width, type.quantityTotal - index * width) },
          (_, i) => {
            const code = label + (i + 1);
            return {
              code,
              number: i + 1,
              taken: taken.has(code),
              held: held.has(code),
            };
          },
        ),
      };
    },
  );
}
