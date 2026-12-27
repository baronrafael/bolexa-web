import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { OrganizerShell } from '../../../core/layout/organizer-shell/organizer-shell';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { Dashboard } from './dashboard';
import { Events } from '../events/events';
import { Orders } from '../orders/orders';

describe('Organizer navigation', () => {
  let harness: RouterTestingHarness;
  const page = () => harness.routeNativeElement!;
  async function ready(selector: string) {
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page().querySelector(selector)).toBeTruthy();
      },
      { timeout: 3000 },
    );
  }
  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'organizer',
            component: OrganizerShell,
            children: [
              { path: 'dashboard', component: Dashboard },
              { path: 'events', component: Events },
              { path: 'events/:eventId/orders', component: Orders },
            ],
          },
        ]),
      ],
    });
    TestBed.inject(MockAuth).switchRole('organizer');
    TestBed.inject(MockDatabase).update((state) => {
      for (const order of state.orders)
        order.createdAt = new Date(Date.now() - 40 * 86400000).toISOString();
      state.orders.push({ ...state.orders[0], id: 'review-test', status: 'manual_review' });
    });
    harness = await RouterTestingHarness.create('/organizer/dashboard');
    await ready('.metrics');
  });
  it('keeps the review queue independent of the sales period and resets to all orders', async () => {
    const changePeriod = async (label: string) => {
      Array.from(page().querySelectorAll<HTMLButtonElement>('main button'))
        .find((button) => button.textContent.trim() === label)!
        .click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    await changePeriod('7 días');
    expect(TestBed.inject(Router).url).toContain('period=7');
    expect(page().querySelector('.metrics')!.textContent).toContain('0 entradas vendidas');
    expect(page().querySelector('.sale')).toBeNull();
    expect(page().querySelector('.queue')!.textContent).toContain('1 pago por revisar');
    await changePeriod('Ver todo el historial');
    expect(TestBed.inject(Router).url).toBe('/organizer/dashboard');
    expect(page().querySelector('.metrics')!.textContent).toContain('3 entradas vendidas');
  });
  it('links each filtered total to the paid orders for that period', async () => {
    await harness.navigateByUrl('/organizer/events');
    TestBed.inject(MockDatabase).update((state) => {
      const recent = state.orders.find((order) => order.status === 'paid')!;
      recent.createdAt = new Date(Date.now() - 14 * 86400000).toISOString();
    });
    await harness.navigateByUrl('/organizer/dashboard?period=30');
    await ready('.sale');
    const link = page().querySelector<HTMLAnchorElement>('.sale')!;
    expect(link.textContent).toContain('Ver 1 orden');
    expect(page().querySelector('.metrics')!.textContent).toContain('1 orden pagada');
    link.click();
    await ready('app-organizer-order-list-item');
    expect(TestBed.inject(Router).url).toContain('period=30');
    expect(page().querySelectorAll('app-organizer-order-list-item')).toHaveLength(1);
  });
  it('opens paid orders for the ranked event and filters the period independently', async () => {
    const row = page().querySelector<HTMLAnchorElement>('.sale')!;
    expect(row.textContent).toContain('Caracas Music Fest');
    expect(row.textContent).toContain('3 entradas');
    expect(row.textContent).toContain('145,00');
    row.click();
    await ready('app-organizer-order-list-item');
    expect(page().querySelectorAll('app-organizer-order-list-item')).toHaveLength(2);
    const range = page().querySelector<HTMLSelectElement>(
      'select[aria-label="Fecha de creación de la orden"]',
    )!;
    range.value = '7';
    range.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(page().querySelectorAll('app-organizer-order-list-item')).toHaveLength(0);
  });
  it('counts all events, expands the preview and opens only pending reviews', async () => {
    expect(page().querySelectorAll('.event-row')).toHaveLength(4);
    page().querySelector<HTMLButtonElement>('main button[aria-expanded]')!.click();
    harness.detectChanges();
    expect(page().querySelectorAll('.event-row')).toHaveLength(5);
    page().querySelector<HTMLAnchorElement>('.queue a')!.click();
    await ready('app-organizer-order-list-item');
    expect(page().querySelectorAll('app-organizer-order-list-item')).toHaveLength(1);
    expect(page().querySelector('app-organizer-order-list-item')!.textContent).toContain(
      'review-test',
    );
  });
  it('scopes links to the chosen event, including on a direct visit', async () => {
    await harness.navigateByUrl('/organizer/events/event-noches-stand-up/orders');
    await ready('app-organizer-event-subnav');
    const chooser = page().querySelector<HTMLSelectElement>('aside select')!;
    expect(chooser.value).toBe('event-noches-stand-up');
    expect(chooser.textContent).not.toContain('Lecheria');
    chooser.value = 'event-caracas-music-fest';
    chooser.dispatchEvent(new Event('change'));
    await ready('app-organizer-order-list-item');
    expect(TestBed.inject(Router).url).toBe('/organizer/events/event-caracas-music-fest/orders');
    expect(page().querySelector('aside a[href$="/reports"]')?.getAttribute('href')).toContain(
      'event-caracas-music-fest',
    );
  });
  it('restores event filters from the URL and clears empty searches', async () => {
    await harness.navigateByUrl('/organizer/events?q=val%C3%A9ncia&estado=published');
    await ready('app-organizer-event-list-item');
    expect(page().querySelectorAll('app-organizer-event-list-item')).toHaveLength(1);
    expect(page().querySelector('article')!.textContent).toContain('Noches de Stand-Up');
    await harness.navigateByUrl('/organizer/events?q=valencia&estado=draft');
    expect(page().textContent).toContain('Sin coincidencias');
    page().querySelector<HTMLButtonElement>('main button.btn-ghost.text-link')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(page().querySelectorAll('app-organizer-event-list-item')).toHaveLength(5);
  });
});
