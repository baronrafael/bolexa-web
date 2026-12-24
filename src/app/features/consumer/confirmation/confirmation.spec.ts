import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { createInitialMockDatabase } from '../../../data-access/mock/mock-data';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { Order } from '../../../data-access/models';
import { Confirmation } from './confirmation';

describe('Order confirmation', () => {
  async function open(changes: Partial<Order> = {}) {
    const state = createInitialMockDatabase();
    const order = { ...state.orders[0], ...changes };
    const event = state.events.find((e) => e.id === order.eventId)!;
    const confirmation = {
      order,
      orderItems: state.orderItems.filter((item) => item.orderId === order.id),
      tickets: state.tickets.filter((ticket) => ticket.orderId === order.id),
      eventDetail: {
        event,
        venue: state.venues.find((v) => v.id === event.venueId),
        ticketTypes: state.ticketTypes.filter((t) => t.eventId === event.id),
      },
    };
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'checkout/:eventId/confirmation/:orderId', component: Confirmation },
        ]),
        { provide: CheckoutRepository, useValue: { getConfirmation: async () => confirmation } },
      ],
    });
    TestBed.inject(MockAuth).switchRole('consumer');
    const harness = await RouterTestingHarness.create(
      '/checkout/' + order.eventId + '/confirmation/' + order.id,
    );
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness.routeNativeElement!;
  }
  it('lists each issued ticket without exposing QR payloads', async () => {
    const page = await open();
    expect(page.querySelectorAll('a[href^="/my-tickets/"]')).toHaveLength(2);
    expect(page.textContent).toContain('75,60');
    expect(page.textContent).not.toContain(createInitialMockDatabase().tickets[0].qrCode);
  });
  it('uses the saved order totals without advertising today’s fee on an older order', async () => {
    const page = await open({ subtotal: 65, fees: 3.25, total: 68.25 });
    const summary = page.querySelector('app-order-summary')!.textContent;
    expect(summary).toContain('65,00');
    expect(summary).toContain('3,25');
    expect(summary).toContain('68,25');
    expect(summary).not.toContain('8 %');
  });
  it('withholds ticket links while the order is in review', async () => {
    const page = await open({ status: 'manual_review' });
    expect(page.textContent).toContain('El pago está en revisión');
    expect(page.querySelector('a[href="/my-tickets"], a[href^="/my-tickets/"]')).toBeNull();
    expect(page.querySelector('a[href="/my-tickets?vista=compras"]')).toBeTruthy();
  });
  it('does not show a different buyer’s order', async () => {
    const page = await open({ userId: 'other' });
    expect(page.textContent).toContain('Orden no encontrada');
    expect(page.textContent).not.toContain('75,60');
  });
});
