import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import {
  OrganizerRepository,
  SaveOrganizerEventInput,
} from '../../../data-access/repositories/organizer-repository';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { eventErrors, inventoryError, TicketDraft } from '../../../data-access/event-rules';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { TicketsRepository } from '../../../data-access/repositories/tickets-repository';
import { mappedTiers } from '../../../shared/ui/zone-map/zone-map';
import { EventForm } from './event-form';

describe('Event editor', () => {
  const org = 'org-producciones-avila';
  let db: MockDatabase;
  let repo: OrganizerRepository;
  let input: SaveOrganizerEventInput;
  const general: TicketDraft = {
    name: 'General',
    currency: 'USD',
    price: 15.25,
    quantityTotal: 20,
    quantitySold: 0,
    status: 'active',
  };
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'new', component: EventForm },
          { path: 'edit/:eventId', component: EventForm },
        ]),
      ],
    });
    TestBed.inject(MockAuth).switchRole('organizer');
    db = TestBed.inject(MockDatabase);
    repo = TestBed.inject(OrganizerRepository);
    input = {
      title: 'Caracas Music Fest',
      venueId: db.state().venues[0].id,
      description: 'Evento de prueba',
      category: 'concert',
      status: 'published',
      startsAt: new Date(Date.now() + 86400000).toISOString(),
    };
  });
  it('links each field to an error only while the message exists', async () => {
    const harness = await RouterTestingHarness.create('/new');
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => expect(page.querySelector('form')).toBeTruthy());
    const title = page.querySelector<HTMLInputElement>('input[required]')!;
    expect(page.querySelector('form [aria-describedby$="-error"]')).toBeNull();
    const photo = page.querySelector<HTMLInputElement>('input[type=url]')!;
    expect(photo.getAttribute('aria-describedby')).toBe('cover-hint');
    expect(page.querySelector('#cover-hint')?.textContent).toContain('images.unsplash.com');
    photo.value = 'https://example.org/photo-123';
    photo.dispatchEvent(new Event('input'));
    page.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await harness.fixture.whenStable();
    expect(title.getAttribute('aria-describedby')).toBe('title-error');
    expect(photo.getAttribute('aria-describedby')).toBe('cover-error');
    expect(page.querySelector('#cover-error')?.textContent).toContain('images.unsplash.com');
    expect(page.querySelector('img[src*="example.org"]')).toBeNull();
    expect(page.querySelector('#title-error')?.textContent).toContain('título');
    for (const el of page.querySelectorAll('form [aria-describedby]')) {
      expect(page.querySelector('#' + el.getAttribute('aria-describedby'))).toBeTruthy();
    }
    title.value = 'Una noche en Caracas';
    title.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(title.hasAttribute('aria-describedby')).toBe(false);
    expect(page.querySelector('#title-error')).toBeNull();
    expect(page.querySelector('app-event-preview h3')?.textContent).toContain(title.value);
  });
  it('keeps draft prices, availability and the seat preview in sync without saving', async () => {
    const harness = await RouterTestingHarness.create('/new');
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => expect(page.querySelector('app-ticket-tier-editor')).toBeTruthy());
    const before = db.snapshot();
    const tier = page.querySelector('app-ticket-tier-editor')!;
    const price = tier.querySelector<HTMLInputElement>('input[inputmode=decimal]')!;
    price.value = '19.95';
    price.dispatchEvent(new Event('input'));
    tier.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await harness.fixture.whenStable();
    const preview = page.querySelector('app-event-preview')!;
    expect(preview.textContent).toContain('19,95');
    expect(tier.querySelector('app-seat-grid')).toBeTruthy();
    const status = tier.querySelector('select')!;
    status.value = 'paused';
    status.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    expect(preview.textContent).toContain('Sin venta');
    expect(page.querySelector('dialog app-tier-prices')?.textContent).toContain('19,95');
    tier.querySelector<HTMLButtonElement>('button')!.click();
    await harness.fixture.whenStable();
    expect(page.querySelector('app-ticket-tier-editor')).toBeNull();
    expect(preview.textContent).not.toContain('19,95');
    expect(db.snapshot()).toEqual(before);
  });
  it('previews the recorded layout and reorders it without changing inventory', async () => {
    const harness = await RouterTestingHarness.create('/edit/event-caracas-music-fest#zones');
    const page = harness.routeNativeElement!;
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page.querySelector('app-zone-map')).toBeTruthy();
      },
      { timeout: 3000 },
    );
    const first = () => page.querySelector('app-zone-map button')!;
    expect(first().textContent).toContain('VIP');
    expect(first().hasAttribute('disabled')).toBe(true);
    const before = db.snapshot();
    page.querySelector<HTMLButtonElement>('[aria-label="Acercar al escenario General"]')!.click();
    harness.detectChanges();
    expect(first().textContent).toContain('General');
    expect(page.querySelector<HTMLInputElement>('#tier-0')?.value).toBe('General');
    expect(db.snapshot()).toEqual(before);
    page.querySelector<HTMLInputElement>('#zones input')!.click();
    harness.detectChanges();
    expect(page.querySelector('app-zone-map')).toBeNull();
  });
  it('saves the requested zone order, appends new tiers and removes the layout on demand', async () => {
    const configured = { ...input, showZoneMap: true };
    await expect(repo.saveEvent(org, null, configured, [general])).rejects.toThrow('dos zonas');
    const event = await repo.saveEvent(org, null, configured, [
      general,
      { ...general, name: 'VIP', price: 55 },
    ]);
    const market = TestBed.inject(EventsRepository);
    const detail = (await market.getEventBySlug(event.slug))!;
    await repo.saveEvent(org, event.id, configured, [...detail.ticketTypes].reverse());
    const extra = await repo.createTicketType(org, event.id, { ...general, name: 'Grada' });
    expect(mappedTiers(extra).map((t) => t.name)).toEqual(['VIP', 'General', 'Grada']);
    const published = await market.getEventBySlug(event.slug);
    expect(mappedTiers(published)[0].price).toBe(55);
    expect(
      TestBed.inject(MockDatabase)
        .state()
        .events.find((e) => e.id === event.id)?.zoneOrder,
    ).toEqual(published?.event.zoneOrder);
    await repo.saveEvent(org, event.id, { ...input, showZoneMap: false }, extra!.ticketTypes);
    expect(mappedTiers(await market.getEventBySlug(event.slug))).toEqual([]);
  }, 10000);
  it('validates seats at payment, issues one per ticket and locks sold layouts', async () => {
    const checkout = TestBed.inject(CheckoutRepository);
    const event = await repo.saveEvent(org, null, input, [{ ...general, seatsPerRow: 6 }]);
    const tier = (await repo.getEvent(org, event.id))!.ticketTypes[0];
    const userId = db.state().users.find((u) => u.role === 'consumer')!.id;
    TestBed.inject(MockAuth).switchUser(userId);
    db.update((s) => {
      s.seatHolds = [
        {
          id: 'layout',
          userId,
          eventId: event.id,
          seats: { [tier.id]: ['A1', 'D2'] },
          expires: Date.now() + 600000,
        },
      ];
    });
    const order = (seats: string[]) =>
      checkout.createOrder({
        userId,
        holdId: 'layout',
        eventId: event.id,
        items: [{ ticketTypeId: tier.id, quantity: seats.length, seats }],
      });
    await expect(order(['A1', 'A1'])).rejects.toThrow('butacas');
    await expect(order(['D3'])).rejects.toThrow('butacas');
    const first = await order(['A1', 'D2']);
    await expect(order(['A1'])).rejects.toThrow('reserva');
    const second = await order(['A1', 'D2']);
    const pay = (orderId: string) =>
      checkout.payOrder({ orderId, paymentMethod: 'card', result: 'approved' });
    expect((await pay(first.id)).tickets.map((t) => t.seat)).toEqual(['A1', 'D2']);
    await expect(pay(second.id)).rejects.toThrow('butacas');
    const wallet = await TestBed.inject(TicketsRepository).listMyTicketItems(userId);
    TestBed.inject(MockAuth).switchRole('organizer');
    expect(wallet.some((t) => t.ticketTypeName?.includes('Butaca D2'))).toBe(true);
    await expect(
      repo.saveEvent(org, event.id, input, [{ ...tier, seatsPerRow: 4 }]),
    ).rejects.toThrow('distribución');
  }, 12000);
  it('saves multiple tiers, resolves duplicate slugs and keeps links stable', async () => {
    const event = await repo.saveEvent(org, null, input, [general, { ...general, name: 'VIP' }]);
    expect(event.slug).toBe('caracas-music-fest-2');
    const detail = await repo.getEvent(org, event.id);
    expect(detail!.ticketTypes).toHaveLength(2);
    const renamed = await repo.saveEvent(
      org,
      event.id,
      { ...input, title: 'Nuevo título' },
      detail!.ticketTypes,
    );
    expect(renamed.slug).toBe(event.slug);
    expect(db.state().ticketTypes.filter((t) => t.eventId === event.id)).toHaveLength(2);
  });
  it('keeps drafts private until they have an available tier', async () => {
    const event = await repo.saveEvent(
      org,
      null,
      { ...input, status: 'draft', description: '' },
      [],
    );
    const market = TestBed.inject(EventsRepository);
    expect(await market.getEventBySlug(event.slug)).toBeNull();
    await expect(
      repo.saveEvent(org, event.id, input, [{ ...general, status: 'paused' }]),
    ).rejects.toThrow('activa');
    expect(db.state().events.find((e) => e.id === event.id)?.status).toBe('draft');
    await repo.saveEvent(org, event.id, input, [general]);
    expect((await market.getEventBySlug(event.slug))?.ticketTypes[0].price).toBe(15.25);
  });
  it('rejects invalid dates, unsafe covers and invalid prices', () => {
    const errors = eventErrors(
      {
        ...input,
        startsAt: '2020-01-01T00:00:00Z',
        endsAt: '2019-01-01T00:00:00Z',
        coverImageUrl: 'javascript:bad',
      },
      [{ ...general, price: 0.001 }],
    );
    for (const key of ['startsAt', 'endsAt', 'coverImageUrl', 'tickets'] as const)
      expect(errors[key]).toBeTruthy();
    expect(inventoryError([general, { ...general, name: ' general ' }])).toContain('diferente');
    expect(inventoryError([{ ...general, quantityTotal: 0 }])).toContain('entera');
    expect(inventoryError([general, { ...general, name: 'VIP', currency: 'VES' }])).toContain(
      'moneda',
    );
  });
  it('prevents partial saves when exceeding venue capacity', async () => {
    const before = db.snapshot();
    await expect(
      repo.saveEvent(org, null, input, [
        general,
        { ...general, name: 'VIP', quantityTotal: before.venues[0].capacity! },
      ]),
    ).rejects.toThrow('aforo');
    expect(db.snapshot()).toEqual(before);
  });
  it('uses current stock when a sale occurred after opening the editor', async () => {
    const event = await repo.saveEvent(org, null, input, [general]);
    const tiers = (await repo.getEvent(org, event.id))!.ticketTypes;
    db.update((state) => {
      state.ticketTypes.find((t) => t.eventId === event.id)!.quantitySold = 5;
    });
    await expect(
      repo.saveEvent(org, event.id, input, [{ ...tiers[0], quantityTotal: 4 }]),
    ).rejects.toThrow('ocupados');
    expect(db.state().ticketTypes.find((t) => t.eventId === event.id)?.quantitySold).toBe(5);
  });
  it('saves a draft once and uses Venezuelan local time', async () => {
    const harness = await RouterTestingHarness.create('/new');
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelector('form')).toBeTruthy();
    });
    const fill = (selector: string, value: string) => {
      const field = page.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
      harness.detectChanges();
    };
    fill('section input', 'Mi evento');
    fill('section:nth-child(2) select', input.venueId);
    fill('input[type=datetime-local]', '2035-04-01T20:15');
    const button = Array.from(page.querySelectorAll('button')).find((el) =>
      el.textContent.includes('Guardar borrador'),
    )!;
    button.click();
    button.click();
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page.querySelector('#result')).toBeTruthy();
      },
      { timeout: 2500 },
    );
    const stored = db.state().events.filter((e) => e.title === 'Mi evento');
    expect(stored).toHaveLength(1);
    expect(stored[0].startsAt).toBe('2035-04-02T00:15:00.000Z');
    expect(stored[0].status).toBe('draft');
  });
});
