import { createInitialMockDatabase } from '../../data-access/mock/mock-data';
import { buyerScenario } from './buyer-scenarios';

describe('buyer scenarios', () => {
  function setup() {
    const data = createInitialMockDatabase();
    const scenario = (id: string) => buyerScenario(data, data.users.find((u) => u.id === id)!);
    const ticket = data.tickets.find((t) => t.id === 'ticket-1001')!;
    return {
      data,
      ticket,
      andrea: () => scenario('user-andrea'),
      lucia: () => scenario('user-lucia'),
    };
  }
  it('takes the new buyer to the home and the ticket holder to her wallet', () => {
    const { andrea, lucia } = setup();
    expect(lucia()).toMatchObject({ path: '/', label: 'Mi primera compra' });
    expect(andrea()).toMatchObject({
      path: '/my-tickets',
      detail: '2 entradas para Caracas Music Fest.',
    });
  });
  it('updates invitations, current ownership and old purchases independently', () => {
    const { data, ticket, andrea, lucia } = setup();
    ticket.invitation = { id: 'test', recipientId: 'user-lucia' };
    expect(lucia().label).toBe('Aceptar una entrada');
    delete ticket.invitation;
    ticket.userId = 'user-lucia';
    expect(lucia().detail).toBe('Una entrada para Caracas Music Fest.');
    expect(andrea().detail).toBe('Una entrada para Caracas Music Fest.');
    data.tickets.forEach((t) => (t.status = 'used'));
    expect(lucia().path).toBe('/my-tickets?vista=historial');
    expect(andrea().path).toBe('/my-tickets?vista=compras');
  });
  it('prioritizes a pending payment over a listing, and ignores expired listings', () => {
    const { data, ticket, andrea } = setup();
    ticket.listing = { id: 'offer', sellerId: ticket.userId, price: 35, currency: 'USD' };
    expect(andrea().path).toBe('/resale?vista=vender');
    const order = data.orders.find((o) => o.id === ticket.orderId)!;
    order.status = 'manual_review';
    expect(andrea().label).toBe('Consultar mi pago');
    order.status = 'paid';
    data.events.find((e) => e.id === ticket.eventId)!.status = 'completed';
    expect(andrea().label).toBe('Mis compras');
  });
});
