import { preparePage, purchasePages } from './purchase-pages';

describe('Preparing purchase pages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('waits for connectivity before preloading a purchase page', () => {
    const load = vi.spyOn(purchasePages, 'queue').mockRejectedValue(new Error('Offline'));
    vi.stubGlobal('navigator', { onLine: false });
    preparePage('queue');
    expect(load).not.toHaveBeenCalled();
    vi.stubGlobal('navigator', { onLine: true });
    preparePage('queue');
    expect(load).toHaveBeenCalledOnce();
  });

  it('avoids speculative downloads with data saver or a slow connection', () => {
    const load = vi.spyOn(purchasePages, 'checkout');
    for (const connection of [
      { saveData: true },
      { effectiveType: '2g' },
      { effectiveType: 'slow-2g' },
    ]) {
      vi.stubGlobal('navigator', { connection });
      preparePage('checkout');
    }
    expect(load).not.toHaveBeenCalled();
  });

  it('coalesces intent signals and permits a retry after a network failure', async () => {
    const load = vi.spyOn(purchasePages, 'event').mockRejectedValue(new Error('Offline'));
    preparePage('event');
    preparePage('event');
    expect(load).toHaveBeenCalledOnce();
    await Promise.resolve();
    preparePage('event');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
