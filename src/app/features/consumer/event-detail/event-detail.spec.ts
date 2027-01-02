import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { MockAuth } from '../../../core/auth/mock-auth';
import { createInitialMockDatabase } from '../../../data-access/mock/mock-data';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { CheckoutPage } from '../checkout-page/checkout-page';
import { EventDetail } from './event-detail';

function fixtureData() {
  const state = createInitialMockDatabase();
  const event = state.events[0];
  return {
    event,
    venue: state.venues.find((v) => v.id === event.venueId)!,
    organizer: state.organizers.find((o) => o.id === event.organizerId)!,
    ticketTypes: state.ticketTypes.filter((t) => t.eventId === event.id),
  };
}

describe('Event ticket selection', () => {
  let detail: ReturnType<typeof fixtureData>;
  let harness: RouterTestingHarness;
  const page = () => harness.routeNativeElement!;
  const content = () => page().textContent.replace(/\s+/g, ' ');
  async function settle() {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  async function open(query = '') {
    harness = await RouterTestingHarness.create('/events/' + detail.event.slug + query);
    await settle();
  }
  async function click(selector: string) {
    page().querySelector<HTMLElement>(selector)!.click();
    await settle();
  }
  beforeEach(() => {
    localStorage.clear();
    detail = fixtureData();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'events/:eventSlug', component: EventDetail },
          { path: 'checkout/:eventId', component: CheckoutPage },
        ]),
        {
          provide: EventsRepository,
          useValue: { getEventBySlug: async () => detail, getEventById: async () => detail },
        },
      ],
    });
    TestBed.inject(MockAuth).switchRole('consumer');
    TestBed.inject(MockDatabase).update((s) => {
      s.events[0].requiresQueue = false;
    });
  });
  afterEach(() => localStorage.clear());
  it('finds adjacent seats and keeps the same hold when entering checkout', async () => {
    Object.assign(detail.ticketTypes[1], {
      quantityTotal: 12,
      quantitySold: 2,
      seatsPerRow: 6,
      soldSeats: ['A3', 'A4'],
    });
    await open();
    expect(content()).toContain('B3, B4');
    await click('.suggest button');
    expect(page().querySelector('[role=timer]')).toBeTruthy();
    expect(content()).toContain('VIP · B3, B4');
    await click('a[href^="/checkout"]');
    expect(page().querySelector('[role=timer]')).toBeTruthy();
    expect(content()).toContain('VIP · B3, B4');
  });
  it('preserves numbered seats across checkout and supports a partial last row', async () => {
    const vip = detail.ticketTypes[1];
    Object.assign(vip, { quantityTotal: 9, quantitySold: 1, seatsPerRow: 4, soldSeats: ['A2'] });
    await open();
    expect(page().querySelectorAll('app-seat-grid .row button')).toHaveLength(9);
    expect(page().querySelector<HTMLButtonElement>('[aria-label*="ocupada"]')?.disabled).toBe(true);
    await click('[aria-label="Fila A, butaca 1"]');
    await click('[aria-label="Fila C, butaca 1"]');
    expect(content()).toContain('VIP · A1, C1');
    await click('a[href^="/checkout"]');
    expect(content()).toContain('VIP · A1, C1');
    await click('.booking summary');
    await vi.waitFor(() => expect(page().querySelector('app-seat-grid')).toBeTruthy());
    await click('[aria-label="Quitar butaca A1"]');
    await click('a[href^="/events/"]');
    expect(page().querySelectorAll('app-seat-grid [aria-pressed=true]')).toHaveLength(1);
    expect(content()).toContain('VIP · C1');
  });
  it('shares zone counts with the list, total and URL and clears all tiers', async () => {
    await open('?city=Caracas');
    const vip = 'app-zone-map button:first-of-type';
    expect(page().querySelector(vip)?.textContent).toContain('VIP');
    await click(vip);
    await click('[aria-label="Agregar entrada General"]');
    expect(content()).toContain('USD 118,80');
    expect(page().querySelector(vip + ' .count')?.textContent).toContain('×1');
    expect(page().querySelector('a[href^="/checkout"]')?.getAttribute('href')).toContain(
      'tt-cmf-vip=1',
    );
    await click('.mobile-total');
    await click('.breakdown button');
    expect(page().querySelector('app-zone-map .count, a[href^="/checkout"]')).toBeNull();
    expect(document.activeElement?.id).toBe('tickets-heading');
    expect(page().querySelector('a[href="/events?city=Caracas"]')).toBeTruthy();
  });
  it('disables paused zones and caps additions at the available stock', async () => {
    const [general, vip] = detail.ticketTypes;
    general.status = 'paused';
    vip.quantityTotal = vip.quantitySold + 1;
    await open();
    expect(page().querySelectorAll('app-zone-map button:disabled')).toHaveLength(1);
    await click('app-zone-map button:enabled');
    expect(page().querySelectorAll('app-zone-map button:disabled')).toHaveLength(2);
    expect(content()).toContain('Límite alcanzado');
    await click('[aria-label="Quitar entrada VIP"]');
    expect(page().querySelector('app-zone-map button:enabled')).toBeTruthy();
  });
  it('keeps numbered zones editable after choosing their last available seat', async () => {
    const vip = detail.ticketTypes[1];
    Object.assign(vip, { quantityTotal: 2, quantitySold: 1, seatsPerRow: 2, soldSeats: ['A2'] });
    await open();
    await click('[aria-label="Fila A, butaca 1"]');
    const zone = 'app-zone-map button[aria-controls="seats-' + vip.id + '"]';
    expect(page().querySelector<HTMLButtonElement>(zone)?.disabled).toBe(false);
    await click(zone);
    expect(document.activeElement?.id).toBe('seats-' + vip.id);
    await click('[aria-label="Fila A, butaca 1"]');
    expect(page().querySelector('app-zone-map .count, a[href^="/checkout"]')).toBeNull();
  });
  it('keeps the list without a diagram when the venue changes', async () => {
    detail.event.venueId = 'other';
    await open();
    expect(page().querySelector('app-zone-map')).toBeNull();
    expect(page().querySelectorAll('output')).toHaveLength(2);
  });
  it('keeps the selection, fee and catalog filters across checkout', async () => {
    await open('?city=Caracas');
    expect(page().querySelector('a[href^="/checkout"]')).toBeNull();
    await click('[aria-label="Agregar entrada General"]');
    await click('[aria-label="Agregar entrada General"]');
    await click('[aria-label="Agregar entrada VIP"]');
    expect(content()).toContain('USD 11,60');
    expect(content()).toContain('USD 156,60');
    await click('a[href^="/checkout"]');
    expect(content()).toContain('USD 156,60');
    await click('a[href^="/events/"]');
    expect(Array.from(page().querySelectorAll('output'), (el) => el.textContent.trim())).toEqual([
      '2',
      '1',
    ]);
    expect(page().querySelector('a[href="/events?city=Caracas"]')).toBeTruthy();
  });
  it('caps restored quantities and ignores fractional counts', async () => {
    const [general, vip] = detail.ticketTypes;
    general.quantityTotal = general.quantitySold + 1;
    await open('?' + general.id + '=15&' + vip.id + '=1.5');
    expect(
      page().querySelector<HTMLButtonElement>('[aria-label="Agregar entrada General"]')!.disabled,
    ).toBe(true);
    expect(content()).toContain('USD 37,80');
    await click('[aria-label="Quitar entrada General"]');
    expect(page().querySelector('a[href^="/checkout"]')).toBeNull();
  });
  it('blocks paused and exhausted tiers even when linked directly', async () => {
    const [general, vip] = detail.ticketTypes;
    general.status = 'paused';
    vip.quantitySold = vip.quantityTotal;
    await open('?' + general.id + '=1&' + vip.id + '=1');
    expect(page().querySelector('output, a[href^="/checkout"]')).toBeNull();
    expect(content()).toContain('Venta pausada');
    expect(content()).toContain('Agotadas');
  });
  it('keeps cents and local currency across both summaries', async () => {
    detail.ticketTypes.forEach((t) => (t.currency = 'VES'));
    detail.ticketTypes[0].price = 12.75;
    await open('?' + detail.ticketTypes[0].id + '=1');
    expect(content()).toContain('12,75');
    expect(content()).toContain('13,77');
    expect(content()).toContain('Bs.S 13,77');
    await click('a[href^="/checkout"]');
    expect(content()).toContain('13,77');
    expect(content()).toContain('Bs.S 13,77');
  });
  it('does not replace a removed tier with another ticket at checkout', async () => {
    await open('?' + detail.ticketTypes[0].id + '=1');
    detail.ticketTypes.shift();
    await click('a[href^="/checkout"]');
    expect(content()).toContain('La disponibilidad cambió');
    await vi.waitFor(() => expect(page().querySelector('output')).toBeTruthy());
    expect(page().querySelector('output')?.textContent.trim()).toBe('0');
  });
  function singleFare() {
    detail.event.slug = 'final-de-temporada';
    detail.event.requiresQueue = false;
    detail.ticketTypes.length = 1;
    return detail.ticketTypes[0];
  }
  it('quotes one admission without selecting or creating a hold', async () => {
    const general = singleFare();
    general.price = 20;
    await open();
    expect(page().querySelector('app-simple-admission')).toBeTruthy();
    expect(page().querySelector('output')?.textContent.trim()).toBe('0');
    expect(content()).toContain('21,60');
    expect(page().querySelector('a[href^="/checkout"], [role=timer]')).toBeNull();
    await click('.bar .btn');
    expect(page().querySelector('output')?.textContent.trim()).toBe('1');
    expect(page().querySelector('a[href^="/checkout"]')?.getAttribute('href')).toContain(
      general.id + '=1',
    );
  });
  it.each(['paused', 'sold out'])(
    'prevents checkout for a single fare that is %s',
    async (state) => {
      const general = singleFare();
      if (state === 'paused') general.status = 'paused';
      else general.quantitySold = general.quantityTotal;
      await open('?' + general.id + '=1');
      expect(content()).toContain(state === 'paused' ? 'Venta pausada' : 'Agotadas');
      expect(page().querySelector('output, .bar, a[href^="/checkout"]')).toBeNull();
      expect(page().querySelector('a[href^="/resale"]')).toBeTruthy();
    },
  );
  it('keeps a single fare read only for organizers', async () => {
    const general = singleFare();
    TestBed.inject(MockAuth).switchRole('organizer');
    await open('?' + general.id + '=1');
    expect(page().querySelector('app-simple-admission, output, a[href^="/checkout"]')).toBeNull();
    expect(content()).toContain('Vista de consulta');
  });
  it('can retry a failed load and recover the quantity of a single fare', async () => {
    const general = singleFare();
    vi.spyOn(TestBed.inject(EventsRepository), 'getEventBySlug').mockRejectedValueOnce(
      new Error('offline'),
    );
    await open('?' + general.id + '=2');
    expect(page().querySelector('app-simple-admission')).toBeNull();
    await click('app-error-state button');
    expect(page().querySelector('app-simple-admission output')?.textContent.trim()).toBe('2');
  });
  it('hides purchase controls for organizers', async () => {
    TestBed.inject(MockAuth).switchRole('organizer');
    await open('?' + detail.ticketTypes[0].id + '=1');
    expect(page().querySelector('output, a[href^="/checkout"]')).toBeNull();
  });
});
