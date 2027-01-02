import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { createInitialMockDatabase } from '../../../data-access/mock/mock-data';
import { ticketState } from '../../../shared/ui/qr-ticket-card/ticket-state';
import { TicketsRepository } from '../../../data-access/repositories/tickets-repository';
import { WalletAccess } from '../wallet-access';
import { TicketDetail } from '../ticket-detail/ticket-detail';
import { MyTickets } from './my-tickets';

describe('Ticket access', () => {
  const state = createInitialMockDatabase();
  const ticket = state.tickets[0];
  const event = state.events[0];
  const start = Date.parse(event.startsAt);
  it('allows late arrival until the defined end', () => {
    expect(ticketState(ticket, event, start + 60000)).toBe('valid');
    expect(ticketState(ticket, event, Date.parse(event.endsAt!))).toBe('expired');
  });
  it('uses Caracas midnight when no end time is known', () => {
    const oneDay = { ...event, startsAt: '2027-01-01T23:00:00Z', endsAt: undefined };
    expect(ticketState(ticket, oneDay, Date.parse('2027-01-02T03:59:59Z'))).toBe('valid');
    expect(ticketState(ticket, oneDay, Date.parse('2027-01-02T04:00:00Z'))).toBe('expired');
  });
  it('excludes unavailable or cancelled events and refunded tickets', () => {
    expect(ticketState(ticket, undefined, start)).toBe('unavailable');
    expect(ticketState(ticket, { ...event, status: 'cancelled' }, start)).toBe('cancelled');
    expect(ticketState({ ...ticket, status: 'refunded' }, event, start)).toBe('refunded');
  });
});
describe('My tickets', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'my-tickets', component: MyTickets },
          { path: 'my-tickets/:ticketId', component: TicketDetail },
        ]),
      ],
    });
    TestBed.inject(MockAuth).switchRole('consumer');
  });
  async function open(url: string) {
    const harness = await RouterTestingHarness.create(url);
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('app-loading-state')).toBeNull();
    });
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness;
  }
  it('groups the two active passes without printing their tokens', async () => {
    const harness = await open('/my-tickets');
    const page = harness.routeNativeElement!;
    expect(page.querySelectorAll('article')).toHaveLength(1);
    expect(page.querySelectorAll('a[href^="/my-tickets/"]')).toHaveLength(2);
    expect(page.textContent).not.toContain('BLX-');
  });
  it.each([
    ['/my-tickets', 'listMyTicketItems', 'article a[href^="/my-tickets/"]'],
    ['/my-tickets?vista=compras', 'listPurchases', 'app-purchase-list .purchase'],
  ] as const)(
    'keeps %s out of the empty state until loading and retry finish',
    async (url, read, rows) => {
      const repo = TestBed.inject(TicketsRepository);
      let fail!: () => void;
      vi.spyOn(repo, read).mockImplementationOnce(
        () =>
          new Promise<never>((_, reject) => {
            fail = () => reject(new Error('Unavailable'));
          }),
      );
      const harness = await RouterTestingHarness.create(url);
      const page = harness.routeNativeElement!;
      harness.detectChanges();
      expect(page.querySelector('app-loading-state')).not.toBeNull();
      expect(page.querySelector('app-empty-wallet')).toBeNull();
      fail();
      await vi.waitFor(() => {
        harness.detectChanges();
        expect(page.querySelector('app-error-state')).not.toBeNull();
      });
      expect(page.querySelector('app-empty-wallet,app-offline-access')).toBeNull();
      page.querySelector<HTMLButtonElement>('app-error-state button')!.click();
      await vi.waitFor(() => {
        harness.detectChanges();
        expect(page.querySelectorAll(rows)).toHaveLength(2);
      });
      expect(page.querySelector('app-error-state')).toBeNull();
    },
  );
  it('distinguishes an offline empty wallet from an account awaiting an invitation', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.tickets = [];
      db.orders = [];
    });
    const access = TestBed.inject(WalletAccess);
    access.online.set(false);
    const harness = await open('/my-tickets');
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Vuelve a conectarte');
    expect(page.querySelector('app-empty-wallet a, aside, nav a[href*="compras"]')).toBeNull();
    access.online.set(true);
    harness.detectChanges();
    expect(page.querySelector('app-empty-wallet a')?.getAttribute('href')).toBe('/events');
    expect(page.textContent).toContain('¿Esperas una transferencia?');
    expect(page.querySelector('nav .numeric')).toBeNull();
    expect(page.querySelectorAll('nav a')).toHaveLength(3);
  });
  it('includes one venue and keeps directions attached to each group, even if the poster is unavailable', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.events[0].coverImageUrl = undefined;
    });
    const harness = await open('/my-tickets');
    const article = harness.routeNativeElement!.querySelector('article')!;
    expect(article.textContent?.match(/Terraza CCCT/g)).toHaveLength(1);
    expect(article.textContent).toContain('Av. La Estancia');
    expect(article.querySelectorAll('.open-qr')).toHaveLength(2);
    expect(article.querySelector('a[download]')?.getAttribute('download')).toBe(
      'caracas-music-fest.ics',
    );
    expect(article.querySelector('app-event-plan a')?.getAttribute('href')).toContain(
      'Terraza%20CCCT',
    );
  });
  it('prioritizes valid admission on the Caracas event day and keeps listed passes out of QR actions', async () => {
    const db = TestBed.inject(MockDatabase);
    const now = Date.now();
    db.update((state) => {
      const event = state.events.find((e) => e.id === state.tickets[0].eventId)!;
      event.startsAt = new Date(now).toISOString();
      event.endsAt = new Date(now + 3600000).toISOString();
      const listed = state.tickets[1];
      listed.listing = { id: 'example', sellerId: listed.userId, price: 35, currency: 'USD' };
    });
    const harness = await open('/my-tickets');
    const page = harness.routeNativeElement!;
    const next = page.querySelector('article.priority');
    expect(next?.textContent).toContain('Hoy');
    expect(next?.querySelectorAll('.open-qr')).toHaveLength(1);
    expect(next?.querySelector('a[href$="/ticket-1001"]')?.textContent).toContain('Ver QR');
    expect(next?.querySelector('a[href$="/ticket-1002"]')?.textContent).toContain('En reventa');
    expect(next?.querySelector('a[href$="/ticket-1002"]')?.textContent).not.toContain('Ver QR');
  });
  it('shows the seat and position to distinguish passes and keeps used tickets out of QR actions', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.tickets[1].seat = 'E2';
    });
    const harness = await open('/my-tickets');
    const active = harness.routeNativeElement!.querySelector('a[href$="/ticket-1002"]');
    expect(active?.textContent).toContain('Butaca E2');
    expect(active?.textContent).toContain('2 de 2');
    await harness.navigateByUrl('/my-tickets?vista=historial');
    harness.detectChanges();
    const history = harness.routeNativeElement!;
    expect(history.querySelector('a[href*="ticket-1003"]')?.textContent).toContain('Usada');
    expect(history.textContent).not.toContain('Ver QR');
  });
  it('changes the QR when navigating between passes and hides it after use', async () => {
    const harness = await open('/my-tickets/ticket-1001');
    const qr = () => harness.routeNativeElement!.querySelector<HTMLImageElement>('button img')?.src;
    const first = qr();
    expect(first).toMatch(/^data:image/);
    await harness.navigateByUrl('/my-tickets/ticket-1002');
    expect(qr()).not.toBe(first);
    expect(qr()).toMatch(/^data:image/);
    await harness.navigateByUrl('/my-tickets/ticket-1003');
    expect(qr()).toBeUndefined();
    expect(harness.routeNativeElement!.textContent).toContain('Ya se registró');
    expect(harness.routeNativeElement!.textContent).not.toContain('BLX-');
  });
  it('includes orders in review without exposing another buyer’s purchases', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.orders[0].userId = 'someone-else';
      db.orders[1].status = 'manual_review';
    });
    const harness = await open('/my-tickets?vista=compras');
    const links = harness.routeNativeElement!.querySelectorAll('a[href^="/checkout/"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toContain('order-1002');
    expect(links[0].textContent).toContain('En revisión');
    expect(links[0].textContent).toContain('Ver estado');
    expect(links[0].textContent).not.toContain('Ver recibo');
    expect(links[0].textContent).toContain('Zelle');
    expect(links[0].textContent).not.toContain(
      createInitialMockDatabase().orders[1].paymentReference!,
    );
  });
  it('leaves the older review in date order, even after the reservation expires', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.orders[0].status = 'expired';
      db.orders[0].paymentCheckPending = true;
    });
    const harness = await open('/my-tickets?vista=compras');
    const links = harness.routeNativeElement!.querySelectorAll('.purchase');
    expect(links[0].textContent).toMatch(/order-1002.*Ver recibo/);
    expect(links[1].textContent).toContain('Reserva vencida · Pago en revisión');
    expect(links[1].textContent).toMatch(/order-1001.*Ver estado/);
  });
  it('keeps bank references and contact details outside the purchase list model', async () => {
    const userId = TestBed.inject(MockAuth).currentUser().id;
    const rows = await TestBed.inject(TicketsRepository).listPurchases(userId);
    expect(rows).toHaveLength(2);
    for (const { order, coverImageUrl } of rows) {
      expect(coverImageUrl).toBeTruthy();
      expect(order).not.toHaveProperty('paymentReference');
      expect(order).not.toHaveProperty('buyerEmail');
      expect(order).not.toHaveProperty('userId');
    }
  });
  it('rejects direct links to another account', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.tickets[0].userId = 'other';
    });
    const harness = await open('/my-tickets/ticket-1001');
    expect(harness.routeNativeElement!.textContent).toContain('Entrada no encontrada');
  });
});
