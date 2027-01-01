import { Directive, input } from '@angular/core';
import type { ParamMap, Params } from '@angular/router';

export function catalogFilters(params: ParamMap | undefined): Params {
  const result: Params = {};
  for (const key of [
    'search',
    'category',
    'date',
    'city',
    'available',
    'budget',
    'seated',
    'sort',
    'view',
  ]) {
    if (params?.has(key)) result[key] = params.get(key);
  }
  if (params?.get('from') === 'favorites') result['from'] = 'favorites';
  return result;
}

// Use the same dynamic imports for intent and for actual router activation.
export const purchasePages = {
  zones: () =>
    import('../../features/consumer/sale-queue/zone-selection/zone-selection').then(
      (m) => m.ZoneSelection,
    ),
  queue: () => import('../../features/consumer/sale-queue/sale-queue').then((m) => m.SaleQueue),
  event: () =>
    import('../../features/consumer/event-detail/event-detail').then((m) => m.EventDetail),
  checkout: () =>
    import('../../features/consumer/checkout-page/checkout-page').then((m) => m.CheckoutPage),
};

type Page = keyof typeof purchasePages;
const requested = new Set<Page>();

export function canPreload() {
  if (navigator.onLine === false) return false;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  return !connection?.saveData && !connection?.effectiveType?.includes('2g');
}

export function preparePage(page: Page) {
  if (requested.has(page) || !canPreload()) return;

  requested.add(page);
  // Only warm the module cache. Navigation, guards and data loads still belong to the router.
  void purchasePages[page]().catch(() => requested.delete(page));
}

@Directive({
  selector: 'a[appPrepareEvent]',
  host: {
    '(focus)': 'prepare()',
    '(pointerenter)': 'prepare()',
  },
})
export class PrepareEvent {
  readonly queued = input<boolean | undefined>(false, { alias: 'appPrepareEvent' });
  protected prepare() {
    preparePage(this.queued() ? 'queue' : 'event');
  }
}
