// Use the same dynamic imports for intent and for actual router activation.
export const purchasePages = {
  event: () =>
    import('../../features/consumer/event-detail/event-detail').then((m) => m.EventDetail),
  checkout: () =>
    import('../../features/consumer/checkout-page/checkout-page').then((m) => m.CheckoutPage),
};

type Page = keyof typeof purchasePages;
const requested = new Set<Page>();

export function preparePage(page: Page) {
  if (requested.has(page)) return;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData || connection?.effectiveType?.includes('2g')) return;

  requested.add(page);
  // Only warm the module cache. Navigation, guards and data loads still belong to the router.
  void purchasePages[page]().catch(() => requested.delete(page));
}
