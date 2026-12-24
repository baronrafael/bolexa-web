import { Currency } from '../models';

export const PLATFORM_FEE_RATE = 0.08;

export interface CheckoutPricingItem {
  quantity: number;
  unitPrice: number;
  currency?: Currency;
}

export interface CheckoutTotals {
  subtotal: number;
  fees: number;
  total: number;
  currency: Currency;
}

function platformFee(subtotal: number): number {
  return Number((subtotal * PLATFORM_FEE_RATE).toFixed(2));
}

// Older orders may have been charged a different rate.
export function platformFeePercent({ subtotal, fees }: CheckoutTotals): number | null {
  return fees === platformFee(subtotal) ? PLATFORM_FEE_RATE * 100 : null;
}

export function calculateOrderTotals(
  items: CheckoutPricingItem[],
  emptyCurrency: Currency = 'USD',
): CheckoutTotals {
  if (new Set(items.map((i) => i.currency ?? 'USD')).size > 1)
    throw new Error('Elige entradas de una sola moneda.');
  const subtotal = items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
  const fees = platformFee(subtotal);

  return {
    subtotal,
    fees,
    total: Number((subtotal + fees).toFixed(2)),
    currency: items[0]?.currency ?? emptyCurrency,
  };
}
