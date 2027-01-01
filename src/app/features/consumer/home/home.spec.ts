import { signal } from '@angular/core';
import { DiscoveryPreferences } from '../discovery-preferences';
import { MockAuth } from '../../../core/auth/mock-auth';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { createInitialMockDatabase } from '../../../data-access/mock/mock-data';
import { buildCollections, similarEvents } from './collections';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { Home } from './home';
import { EventsList } from '../events-list/events-list';
import {
  createEventSearch,
  lowestAvailable,
  eventSuggestions,
  filterTicketTypes,
} from '../../../shared/search/event-discovery';

const state = createInitialMockDatabase();
const details = state.events.map((event) => ({
  event,
  venue: state.venues.find((v) => v.id === event.venueId)!,
  organizer: state.organizers.find((o) => o.id === event.organizerId)!,
  ticketTypes: state.ticketTypes.filter((t) => t.eventId === event.id),
}));
describe('Event discovery', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Home },
          { path: 'events', component: EventsList },
        ]),
        {
          provide: EventsRepository,
          useValue: {
            paidQuantities: signal(new Map([[details[0].ticketTypes[0].id, 2]])),
            catalogSnapshot: vi.fn().mockReturnValue(details),
            listEvents: vi.fn().mockResolvedValue(details),
          },
        },
      ],
    });
  });
  it('renders the stored catalog on the first frame without a second read', async () => {
    const repo = TestBed.inject(EventsRepository);
    const page = TestBed.createComponent(Home);
    page.detectChanges();
    expect(page.nativeElement.querySelector('.spotlight h1')?.textContent).toContain(
      'Caracas Music Fest',
    );
    await page.whenStable();
    expect(repo.listEvents).not.toHaveBeenCalled();
  });
  it('can load the catalog when no local snapshot is available', async () => {
    const repo = TestBed.inject(EventsRepository);
    vi.mocked(repo.catalogSnapshot).mockImplementationOnce(() => {
      throw Error('No snapshot');
    });
    const page = TestBed.createComponent(Home);
    page.detectChanges();
    await page.whenStable();
    page.detectChanges();
    expect(repo.listEvents).toHaveBeenCalledOnce();
    expect(page.nativeElement.querySelector('.spotlight h1')?.textContent).toContain(
      'Caracas Music Fest',
    );
  });
  it('keeps the five latest confirmed queries and interests isolated by buyer', async () => {
    const prefs = TestBed.inject(DiscoveryPreferences);
    const auth = TestBed.inject(MockAuth);
    await prefs.toggle('concert');
    for (const query of [
      'A',
      'Caracas',
      'Teatro',
      'Música',
      '10K',
      'Lechería',
      'festival',
      '  lecheria  ',
    ])
      await prefs.remember(query);
    expect(prefs.recent()).toEqual(['lecheria', 'festival', '10K', 'Música', 'Teatro']);
    auth.switchUser('user-lucia');
    expect(prefs.recent()).toEqual([]);
    expect(prefs.interests().size).toBe(0);
    auth.switchUser('user-andrea');
    expect(prefs.interests().has('concert')).toBe(true);
    await prefs.clear();
    expect(prefs.recent()).toEqual([]);
  });
  it('shows the chosen category in Para ti and allows deselection', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const option = page.querySelector<HTMLButtonElement>('[aria-label="Mis intereses"] button')!;
    option.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(option.getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('app-event-collections ol')?.textContent).toContain('Tu interés');
    option.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(option.getAttribute('aria-pressed')).toBe('false');
  });
  it('moves the preferred city to the front without hiding events or affecting another buyer', async () => {
    const prefs = TestBed.inject(DiscoveryPreferences);
    const auth = TestBed.inject(MockAuth);
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    await prefs.preferCity('Lecheria');
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('Lecheria 10K');
    expect(page.querySelectorAll('app-event-card')).toHaveLength(details.length - 3);
    auth.switchUser('user-lucia');
    expect(prefs.city()).toBe('');
    auth.switchUser('user-andrea');
    expect(prefs.city()).toBe('Lecheria');
    await prefs.preferCity('');
    harness.detectChanges();
    expect(page.querySelector('h1')?.textContent).toContain(details[0].event.title);
  });
  it('ranks direct title matches before description matches, caps the list and respects filtered results', () => {
    const matches = signal([...details].reverse());
    const query = signal('c');
    const suggestions = eventSuggestions(matches, query);
    expect(suggestions()).toEqual([]);
    query.set('CÁ');
    expect(suggestions()).toHaveLength(4);
    expect(suggestions()[0].key).toBe('caracas-music-fest');
    matches.set([]);
    expect(suggestions()).toEqual([]);
  });
  it('requires availability, seat and USD price on the same ticket type', () => {
    const show = details.find((d) => d.event.slug === 'noches-de-stand-up')!;
    const [general, platea] = show.ticketTypes;
    const types = [
      general,
      platea,
      { ...platea, price: 1, currency: 'VES' as const },
      { ...platea, price: 2, status: 'paused' as const },
    ];
    expect(filterTicketTypes(types, 20, true)).toEqual([]);
    expect(filterTicketTypes(types, 20, false)).toEqual([general]);
    expect(filterTicketTypes(types, 26, true)).toEqual([]);
    expect(filterTicketTypes(types, 28.08, true)).toEqual([platea]);
  });
  it('excludes the current event and unavailable matches from similar events', () => {
    const current = details[0];
    const other = { ...current, event: { ...current.event, id: 'other' } };
    const empty = { ...current, event: { ...current.event, id: 'empty' }, ticketTypes: [] };
    expect(similarEvents(current, [current, other, empty])).toEqual([other]);
  });
  it('recalls an explicit catalog search without saving intermediate keystrokes', async () => {
    const harness = await RouterTestingHarness.create('/events');
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    const input = page.querySelector('input')!;
    input.value = 'Caracas';
    input.dispatchEvent(new Event('input'));
    const prefs = TestBed.inject(DiscoveryPreferences);
    expect(prefs.recent()).toEqual([]);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await vi.waitFor(() => expect(prefs.recent()).toEqual(['Caracas']));
    await harness.navigateByUrl('/');
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('app-recent-searches button')!
      .click();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('input')!.value).toBe('Caracas');
  });
  it('ranks available events by combined sales and skips empty collections', () => {
    const one = details[0],
      two = details[1];
    const soldOut = {
      ...two,
      ticketTypes: two.ticketTypes.map((t) => ({ ...t, quantitySold: t.quantityTotal })),
    };
    expect(buildCollections([soldOut], new Set(), new Map())).toEqual([]);
    const smaller = { ...two, ticketTypes: [{ ...two.ticketTypes[0], quantitySold: 100 }] };
    const quantities = new Map([
      [one.ticketTypes[0].id, 1],
      [one.ticketTypes[1].id, 2],
      [smaller.ticketTypes[0].id, 2],
    ]);
    const groups = buildCollections([smaller, one, soldOut, details[6]], new Set(), quantities);
    expect(groups[0].items.map((i) => i.detail)).toEqual([one, smaller]);
    expect(groups[0].id).toBe('popular');
    expect(
      buildCollections([smaller, one], new Set(), new Map()).some((g) => g.id === 'popular'),
    ).toBe(false);
  });
  it('uses the available USD price for budget picks', () => {
    const withPrice = (price: number, currency: 'USD' | 'VES') => ({
      ...details[0],
      ticketTypes: [{ ...details[0].ticketTypes[0], price, currency }],
    });
    const groups = buildCollections(
      [
        withPrice(20, 'USD'),
        withPrice(18.53, 'USD'),
        withPrice(18.52, 'USD'),
        withPrice(1, 'VES'),
        withPrice(21, 'USD'),
        withPrice(12, 'USD'),
      ],
      new Set(),
      new Map(),
    );
    expect(groups.find((g) => g.id === 'budget')?.items.map((i) => i.type.price)).toEqual([
      12, 18.52,
    ]);
  });
  it('restores discovery after the last favorite and keeps a single paid event in the ranking', async () => {
    localStorage.clear();
    const favorites = TestBed.inject(FavoritesRepository);
    const id = details[0].event.id;
    await favorites.toggle(id);
    try {
      const harness = await RouterTestingHarness.create('/');
      await harness.fixture.whenStable();
      harness.detectChanges();
      const section = harness.routeNativeElement!.querySelector('app-event-collections')!;
      expect(section.querySelector('[aria-pressed=true]')?.textContent).toContain('Para ti');
      expect(section.querySelector('.caption')?.textContent).toContain(details[0].event.title);
      expect(section.querySelector('a[href="/events/' + details[0].event.slug + '"]')).toBeNull();
      await favorites.toggle(id);
      harness.detectChanges();
      expect(section.querySelector('[aria-pressed=true]')?.textContent).toContain(
        'Música y fiesta',
      );
      Array.from(section.querySelectorAll<HTMLButtonElement>('.choices button'))
        .find((b) => b.textContent.includes('Más vendidos'))!
        .click();
      harness.detectChanges();
      expect(section.querySelectorAll('.rank')).toHaveLength(1);
      expect(section.querySelector('ol')!.textContent).toContain(details[0].event.title);
      Array.from(section.querySelectorAll<HTMLButtonElement>('.choices button'))
        .find((b) => b.textContent.includes('Deportes'))!
        .click();
      harness.detectChanges();
      expect(section.querySelector('ol')?.textContent).toContain('Lecheria 10K');
    } finally {
      localStorage.clear();
    }
  });
  it('matches separate fields, ignores accents and requires each word', () => {
    const events = signal(details);
    const query = signal('  CCCT  concierto caracas  ');
    const results = createEventSearch(events, query);
    expect(results()).toContain(details[0]);
    query.set('Lechería RUNNING');
    expect(results()).toContain(details[1]);
    query.set('Lechería teatro');
    expect(results()).not.toContain(details[1]);
    query.set('  ');
    expect(results()).toBe(details);
  });
  it('rebuilds the search index when the catalog is refreshed', () => {
    const events = signal(details);
    const results = createEventSearch(events, signal('CCCT'));
    expect(results()).toContain(details[0]);
    events.set([]);
    expect(results()).toEqual([]);
    events.set([details[0]]);
    expect(results()).toEqual([details[0]]);
  });
  it('excludes inactive and exhausted tiers from the starting price', () => {
    const [first, second] = details[0].ticketTypes;
    expect(lowestAvailable([{ ...first, status: 'paused' }, second])).toBe(second);
    expect(lowestAvailable([{ ...first, quantitySold: first.quantityTotal }])).toBeUndefined();
  });
  it('cycles through the featured events and updates the destination', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const click = (name: string) => {
      page.querySelector<HTMLButtonElement>('button[aria-label="' + name + '"]')!.click();
      harness.detectChanges();
    };
    click('Evento anterior');
    expect(page.querySelector('h1')?.textContent).toContain(details[2].event.title);
    click('Siguiente evento');
    expect(page.querySelector('h1')?.textContent).toContain(details[0].event.title);
    expect(page.querySelector('section a')?.getAttribute('href')).toBe(
      '/events/' + details[0].event.slug,
    );
  });
  it('keeps the current search on direct card links and clears an empty result', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const input = page.querySelector('input')!;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();
    };
    expect(page.querySelector('app-event-card h3')).toBeTruthy();
    type('lecheria');
    expect(page.querySelector('app-event-card h2')).toBeTruthy();
    expect(page.querySelectorAll('app-event-card')).toHaveLength(1);
    expect(page.querySelector('app-event-card a')?.getAttribute('href')).toContain(
      '?search=lecheria',
    );
    type('no-matches');
    expect(page.querySelector('.discovery h2')?.textContent).toContain('No encontramos');
    expect(page.querySelectorAll('app-event-card')).toHaveLength(0);
    Array.from(page.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Limpiar filtros'))!
      .click();
    harness.detectChanges();
    expect(input.value).toBe('');
    expect(page.querySelectorAll('app-event-card')).toHaveLength(details.length - 3);
  });
  it('filters by city, combines with search and clears both controls', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const city = page.querySelector('select')!;
    city.value = 'Lecheria';
    city.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(page.querySelectorAll('app-event-card')).toHaveLength(1);
    expect(page.querySelector('app-event-card a')?.getAttribute('href')).toContain('city=Lecheria');
    const input = page.querySelector('input')!;
    input.value = 'Caracas';
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(page.querySelector('app-event-card')).toBeNull();
    Array.from(page.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Limpiar filtros'))!
      .click();
    harness.detectChanges();
    expect(city.value).toBe('');
    expect(input.value).toBe('');
    expect(page.querySelectorAll('app-event-card')).toHaveLength(details.length - 3);
  });
  it('selects a specific featured event without changing the catalog', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const preview = () =>
      Array.from(page.querySelectorAll('app-event-card a')).map((a) => a.getAttribute('href'));
    expect(preview()).toEqual(details.slice(3).map((d) => '/events/' + d.event.slug));
    const posters = page.querySelectorAll<HTMLButtonElement>('.posters button');
    posters[2].click();
    harness.detectChanges();
    expect(posters[2].getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('.spotlight a')?.getAttribute('href')).toBe(
      '/events/' + details[2].event.slug,
    );
    expect(page.querySelectorAll('app-event-card')).toHaveLength(details.length - 3);
  });
  it('restores catalog filters and resets the URL', async () => {
    const harness = await RouterTestingHarness.create(
      '/events?category=running&city=Lecheria&search=10K&date=next_90_days&sort=name&available=1',
    );
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelectorAll('app-event-card')).toHaveLength(1);
    expect(page.querySelector('app-event-card a')?.getAttribute('href')).toContain('available=1');
    Array.from(page.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Limpiar filtros'))!
      .click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/events');
    expect(page.querySelectorAll('app-event-card')).toHaveLength(details.length);
  });
});
