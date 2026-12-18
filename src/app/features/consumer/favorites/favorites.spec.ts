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
  it('persists the selection per buyer and clears it when the demo resets', () => {
    const auth = TestBed.inject(MockAuth),
      db = TestBed.inject(MockDatabase),
      repo = TestBed.inject(FavoritesRepository);
    repo.toggle(id);
    expect(
      new MockDatabase().state().users.find((u) => u.id === auth.currentUser().id)
        ?.favoriteEventIds,
    ).toEqual([id]);
    auth.switchRole('organizer');
    expect(repo.ids().size).toBe(0);
    repo.toggle(id);
    auth.switchRole('consumer');
    expect(repo.ids().has(id)).toBe(true);
    db.reset();
    expect(repo.ids().size).toBe(0);
  });
  it('keeps the heart separate from navigation, restores favorites and reserves the purchase bar', async () => {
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
    const heart = 'app-event-card app-favorite-button button';
    await wait(heart);
    expect(page.querySelectorAll('.dock-nav a')).toHaveLength(5);
    page.querySelector<HTMLButtonElement>(heart)!.click();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/events');
    expect(page.querySelector(heart)?.getAttribute('aria-pressed')).toBe('true');
    await harness.navigateByUrl('/favorites');
    await wait(heart);
    const url = page.querySelector('app-event-card a')!.getAttribute('href')!;
    expect(url).toContain('from=favorites');
    page.querySelector<HTMLButtonElement>(heart)!.click();
    harness.detectChanges();
    expect(page.querySelector('app-event-card')).toBeNull();
    page.querySelector<HTMLButtonElement>('.undo')!.click();
    harness.detectChanges();
    expect(page.querySelectorAll('app-event-card')).toHaveLength(1);
    await harness.navigateByUrl(url);
    await wait('main .back');
    expect(page.querySelector('.back')?.getAttribute('href')).toBe('/favorites');
    expect(page.querySelector('.dock-nav')).toBeNull();
    const add = 'button[aria-label^="Agregar entrada"]:not([disabled])';
    await wait(add);
    page.querySelector<HTMLButtonElement>(add)!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(page.querySelector('main .back')?.getAttribute('href')).toBe('/favorites');
    expect(page.querySelector('a[href^="/checkout/"]')?.getAttribute('href')).toContain(
      'from=favorites',
    );
    await harness.navigateByUrl('/my-tickets?vista=compras');
    harness.detectChanges();
    expect(page.querySelector('.dock-nav [aria-current]')?.getAttribute('href')).toBe(
      '/my-tickets',
    );
  }, 10000);
  it('keeps saved events private when another profile visits the route', async () => {
    TestBed.inject(MockAuth).switchRole('scanner');
    await RouterTestingHarness.create('/favorites');
    expect(TestBed.inject(Router).url).toContain('/access-denied');
  });
});
