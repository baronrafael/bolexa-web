import { priceWithService } from '../../data-access/pricing/checkout-pricing';
import type { TicketType } from '../../data-access/models';

export function formatTicketPrice(type: Pick<TicketType, 'price' | 'currency'>) {
  return formatMoneyEsVe(priceWithService(type.price), type.currency);
}

// Keep the expensive locale setup out of table rows and Angular template checks.
const dates = new Map<string, Intl.DateTimeFormat>();
const amounts = new Map<string, Intl.NumberFormat>();

function formatter<T>(cache: Map<string, T>, key: string, create: () => T): T {
  const cached = cache.get(key);
  if (cached) return cached;
  const value = create();
  if (cache.size >= 32) cache.clear();
  cache.set(key, value);
  return value;
}

export function formatDateEsVe(
  value: string | Date,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
): string {
  const format = formatter(
    dates,
    JSON.stringify(options),
    () => new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', ...options }),
  );
  return format.format(new Date(value));
}

export function formatMoneyEsVe(
  value: number,
  currency = 'USD',
  options: Intl.NumberFormatOptions = {},
): string {
  const format = formatter(
    amounts,
    JSON.stringify([currency, options]),
    () => new Intl.NumberFormat('es-VE', { currency, style: 'currency', ...options }),
  );
  return format.format(value);
}

export function normalizeSearch(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}
