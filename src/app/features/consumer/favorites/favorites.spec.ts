import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { routes } from '../../../app.routes';

describe('Buyer navigation and favorites', () => {
  const id = 'event-caracas-music-fest';
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('persists the selection per buyer and clears it when the demo resets', async () => {
    const auth = TestBed.inject(MockAuth),
      db = TestBed.inject(MockDatabase),
      repo = TestBed.inject(FavoritesRepository);
    await repo.toggle(id);
    expect(
      TestBed.inject(MockDatabase)
        .state()
        .users.find((u) => u.id === auth.currentUser().id)?.favoriteEventIds,
    ).toEqual([id]);
    auth.switchRole('organizer');
    expect(repo.ids().size).toBe(0);
    await repo.toggle(id);
    auth.switchRole('consumer');
    expect(repo.ids().has(id)).toBe(true);
    db.reset();
    expect(repo.ids().size).toBe(0);
  });
  it('keeps the heart separate from navigation, restores favorites and reserves the purchase bar', async () => {
    // JSDOM has no viewport. Leave deferred recommendations outside the visible area.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const harness = await RouterTestingHarness.create('/events');
    const page = harness.routeNativeElement!;
    const wait = async (selector: string) =>
      vi.waitFor(
        () => {
          harness.detectChanges();
          expect(page.querySelector(selector)).toBeTruthy();
        },
        { timeout: 3500 },
      );
    const heart = 'main app-favorite-button button';
    await wait(heart);
    expect(
      [...page.querySelectorAll('.dock-nav a:not(.sell)')].map((a) => a.getAttribute('href')),
    ).toEqual(['/', '/events', '/my-tickets', '/favorites', '/profile']);
    page.querySelector<HTMLButtonElement>(heart)!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/events');
    expect(page.querySelector(heart)?.getAttribute('aria-pressed')).toBe('true');
    await harness.navigateByUrl('/favorites');
    await wait(heart);
    const url = page.querySelector('main article a')!.getAttribute('href')!;
    expect(url).toContain('from=favorites');
    page.querySelector<HTMLButtonElement>(heart)!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(page.querySelector('main article')).toBeNull();
    page.querySelector<HTMLButtonElement>('.undo')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(page.querySelectorAll('main article')).toHaveLength(1);
    await harness.navigateByUrl(url);
    await wait('main .back');
    expect(page.querySelector('.back')?.getAttribute('href')).toBe('/favorites');
    expect(page.querySelector('.dock-nav')).toBeNull();
    await wait('[data-phase="welcome"]');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    TestBed.inject(MockDatabase).update((state) => {
      state.queuePasses = [
        { id: 'demo-turn', eventId: id, userId: 'user-andrea', expires: Date.now() + 600000 },
      ];
    });
    const add = 'button[aria-label^="Agregar entrada"]:not([disabled])';
    await wait(add);
    page.querySelector<HTMLButtonElement>(add)!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(page.querySelector('app-zone-selection .turn .brand-link')?.getAttribute('href')).toBe(
      '/favorites',
    );
    expect(page.querySelector('a[href^="/checkout/"]')?.getAttribute('href')).toContain(
      'from=favorites',
    );
    await harness.navigateByUrl('/my-tickets?vista=compras');
    harness.detectChanges();
    expect(page.querySelector('.dock-nav [aria-current]')?.getAttribute('href')).toBe(
      '/my-tickets',
    );
  }, 10000);
  it('keeps an unavailable offer saved and drops undo when the account changes', async () => {
    const db = TestBed.inject(MockDatabase);
    await TestBed.inject(FavoritesRepository).toggle(id);
    db.update((state) => {
      for (const type of state.ticketTypes.filter((type) => type.eventId === id))
        type.status = 'paused';
    });
    const harness = await RouterTestingHarness.create('/favorites');
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelector('main article')?.textContent).toContain('Venta pausada');
    });
    expect(page.querySelector('main article')?.textContent).not.toContain('Desde');
    page.querySelector<HTMLButtonElement>('main app-favorite-button button')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(page.querySelector('.undo')).toBeTruthy();
    TestBed.inject(MockAuth).switchUser('user-lucia');
    harness.detectChanges();
    expect(page.querySelector('.undo')).toBeNull();
    expect(page.querySelector('main app-empty-state')).toBeTruthy();
  });
  it('keeps saved events private when another profile visits the route', async () => {
    TestBed.inject(MockAuth).switchRole('scanner');
    await RouterTestingHarness.create('/favorites');
    expect(TestBed.inject(Router).url).toContain('/access-denied');
  });
});
