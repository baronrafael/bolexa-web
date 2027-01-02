import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { createInitialMockDatabase } from '../../../data-access/mock/mock-data';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { Order } from '../../../data-access/models';
import { receiptData } from './receipt-data';
import { Confirmation } from './confirmation';

describe('Order confirmation', () => {
  async function open(
    changes: Partial<Order> = {},
    prepare?: (state: ReturnType<typeof createInitialMockDatabase>) => void,
  ) {
    const state = createInitialMockDatabase();
    prepare?.(state);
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
        {
          provide: CheckoutRepository,
          useValue: { persisted: () => true, getConfirmation: async () => confirmation },
        },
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
  it('restricts the downloadable receipt to paid orders and never exports account or admission data', async () => {
    const state = createInitialMockDatabase();
    const order = {
      ...state.orders[0],
      buyerName: 'Ana',
      buyerEmail: 'ana@example.org',
      buyerPhone: '12345678',
      paymentReference: 'PM-PRIVATE',
    };
    const line = {
      label: 'General',
      quantity: 2,
      currency: order.currency,
      unitPrice: 35,
      privateNote: 'never',
    };
    const data = receiptData(order, [line], null, 'Pago móvil');
    expect(Object.keys(data).sort()).toEqual([
      'currency',
      'date',
      'fees',
      'id',
      'items',
      'method',
      'starts',
      'subtotal',
      'title',
      'total',
      'venue',
    ]);
    expect(data.items).toEqual([{ label: 'General', quantity: 2, unitPrice: 35 }]);
    expect(data.total).toBe(75.6);
    expect((await open(order)).querySelector('app-receipt-download')).not.toBeNull();
  });
  it.each(['refunded', 'failed', 'pending', 'manual_review', 'cancelled', 'expired'] as const)(
    'does not generate a paid PDF for %s',
    async (status) => {
      const page = await open({ status });
      expect(page.querySelector('app-receipt-download,app-receipt-share')).toBeNull();
    },
  );
  it('links a used ticket to its details without promising another QR', async () => {
    const page = await open({ id: 'order-1002' });
    const link = page.querySelector('a[href="/my-tickets/ticket-1003"]');
    expect(link?.textContent).toContain('Usada');
    expect(link?.textContent).toContain('Ver detalle');
    expect(page.textContent).not.toContain('QR');
    expect(page.textContent).not.toContain('entradas están listas');
  });
  it('withholds access to a transferred ticket and preserves the other pass', async () => {
    const page = await open({}, (db) => {
      db.tickets[0].userId = 'user-lucia';
    });
    expect(page.textContent).toContain('Entrada transferida');
    expect(page.textContent).not.toContain('Tus entradas están listas');
    expect(page.querySelector('a[href$="ticket-1001"]')).toBeNull();
    expect(page.querySelector('a[href$="ticket-1002"]')?.textContent).toContain('2 de 2');
  });
  it('does not announce an incomplete order as fully issued', async () => {
    const page = await open({}, (db) => {
      db.tickets.splice(1, 1);
    });
    expect(page.querySelector('h1')?.textContent).toContain('Detalle de la compra');
    expect(page.querySelectorAll('a[href^="/my-tickets/"]')).toHaveLength(1);
  });
  it.each(['failed', 'cancelled', 'pending', 'expired', 'refunded'] as const)(
    'keeps the receipt and hides ticket actions for %s',
    async (status) => {
      const page = await open({ status });
      expect(page.querySelector('a[href^="/my-tickets/"]')).toBeNull();
      expect(page.querySelector('app-order-summary')?.textContent).toContain('75,60');
      expect(page.querySelector('a[href^="/security/new"]')).toBeTruthy();
    },
  );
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
    expect(page.querySelector('h1')?.textContent).toContain('Pago en revisión');
    expect(page.textContent).toContain('No vuelvas a pagar');
    expect(page.querySelector('a[href="/my-tickets"], a[href^="/my-tickets/"]')).toBeNull();
    expect(page.querySelector('a[href="/my-tickets?vista=compras"]')).toBeTruthy();
  });
  it('refreshes the same under-review receipt without exposing the reference or offering another payment', async () => {
    const page = await open({ status: 'manual_review', paymentReference: 'PM-TEST-PRIVATE' });
    const repository = TestBed.inject(CheckoutRepository);
    const refresh = vi.spyOn(repository, 'getConfirmation');
    const control = page.querySelector<HTMLButtonElement>('.operations button')!;
    control.focus();
    control.click();
    control.click();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(refresh).toHaveBeenCalledExactlyOnceWith('order-1001');
    expect(page.textContent).not.toContain('PM-TEST-PRIVATE');
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Estado actualizado');
    expect(page.querySelector('form')).toBeNull();
  });
  it('does not show a different buyer’s order', async () => {
    const page = await open({ userId: 'other' });
    expect(page.textContent).toContain('Orden no encontrada');
    expect(page.textContent).not.toContain('75,60');
  });
});
