import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import axe from 'axe-core';
import { routes } from './app.routes';
import { MockAuth } from './core/auth/mock-auth';

const event = 'event-caracas-music-fest';
const cases = {
  consumer: [
    '/',
    '/events',
    '/events/caracas-music-fest',
    '/checkout/' + event + '?tt-cmf-general=1',
    '/checkout/' + event + '/confirmation/order-1001',
    '/notifications',
    '/favorites',
    '/my-tickets',
    '/my-tickets/ticket-1001',
    '/profile',
    '/sell',
  ],
  organizer: [
    '/organizer/dashboard',
    '/organizer/events',
    '/organizer/events/new',
    ...['', '/edit', '/orders', '/attendees', '/reports', '/ticket-types'].map(
      (path) => '/organizer/events/' + event + path,
    ),
  ],
  scanner: [
    '/scan/events',
    ...['', '/scanner', '/attendees', '/stats'].map((path) => '/scan/events/' + event + path),
  ],
};
for (const role of ['consumer', 'organizer', 'scanner'] as const) {
  describe(role + ' accessibility', () => {
    it.each(cases[role])(
      '%s',
      async (url) => {
        localStorage.clear();
        TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
        TestBed.inject(MockAuth).switchRole(role);
        const harness = await RouterTestingHarness.create(url);
        expect(TestBed.inject(Router).url).toBe(url);
        const page = harness.routeNativeElement!;
        await vi.waitFor(
          () => {
            harness.detectChanges();
            expect(page.querySelector('app-loading-state')).toBeNull();
            expect(page.querySelector('main h1')).toBeTruthy();
          },
          { timeout: 3500 },
        );
        // jsdom has no layout or pixel rendering. Check contrast separately.
        const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
        const result = await axe
          .run(page, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
            rules: { 'color-contrast': { enabled: false } },
          })
          .finally(() => canvas.mockRestore());
        expect(
          result.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(' '))]),
        ).toEqual([]);
      },
      10000,
    );
  });
}
