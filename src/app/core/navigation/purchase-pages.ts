import { Directive, input } from '@angular/core';

export const seatedSlug = 'noches-de-stand-up';

// Use the same dynamic imports for intent and for actual router activation.
export const purchasePages = {
  seats: () =>
    import('../../features/consumer/seat-selection/seat-selection').then((m) => m.SeatSelection),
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
    '(focus)': 'prepare($event)',
    '(pointerenter)': 'prepare($event)',
  },
})
export class PrepareEvent {
  readonly queued = input<boolean | undefined>(false, { alias: 'appPrepareEvent' });
  protected prepare(event: Event) {
    preparePage(
      this.queued()
        ? 'queue'
        : (event.currentTarget as HTMLAnchorElement).pathname === '/events/' + seatedSlug
          ? 'seats'
          : 'event',
    );
  }
}
