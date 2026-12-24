import { preparePage, purchasePages } from './purchase-pages';

describe('Preparing purchase pages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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
