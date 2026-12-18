import { validSeats } from '../seating';
import { Event, MockDatabaseState, Order, Ticket } from '../models';
import { createMockId, nowIso } from '../mock/mock-helpers';

export function isOnSale(event: Event): boolean {
  return event.status === 'published' && Date.parse(event.startsAt) > Date.now();
}

export function validateSelection(
  state: MockDatabaseState,
  eventId: string,
  items: readonly { ticketTypeId: string; quantity: number; seats?: string[] }[],
  holdId?: string,
  userId?: string,
) {
  if (!state.events.some((event) => event.id === eventId && isOnSale(event)))
    throw new Error('La venta de este evento ya no está disponible.');
  if (!items.length || new Set(items.map((i) => i.ticketTypeId)).size !== items.length)
    throw new Error('Revisa los tipos de entrada seleccionados.');
  return items.map((item) => {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1)
      throw new Error('Selecciona una cantidad válida.');
    const ticketType = state.ticketTypes.find(
      (t) => t.id === item.ticketTypeId && t.eventId === eventId,
    );
    if (!ticketType || ticketType.status !== 'active')
      throw new Error('Este tipo de entrada ya no está disponible.');
    if (ticketType.quantityTotal - ticketType.quantitySold < item.quantity)
      throw new Error('No quedan suficientes entradas. Actualiza la selección.');
    if (!validSeats(ticketType, item.seats ?? [], item.quantity))
      throw new Error('Revisa las butacas. Alguna ya no está disponible o cambió la distribución.');
    if (item.seats?.length) {
      const holds = (state.seatHolds ?? []).filter(
        (h) => h.eventId === eventId && h.expires > Date.now(),
      );
      const own = holds.find((h) => h.id === holdId && h.userId === userId);
      if (holdId && !item.seats.every((code) => own?.seats[ticketType.id]?.includes(code)))
        throw new Error('La reserva venció o cambió. Revisa tus butacas.');
      if (
        holds.some(
          (h) => h !== own && item.seats?.some((code) => h.seats[ticketType.id]?.includes(code)),
        )
      )
        throw new Error('Hay butacas reservadas. Elige otras ubicaciones.');
    }
    return { ticketType, item };
  });
}

export function fulfillOrder(state: MockDatabaseState, order: Order): Ticket[] {
  if (order.status === 'paid') return state.tickets.filter((t) => t.orderId === order.id);
  if (order.status !== 'pending' && order.status !== 'manual_review')
    throw new Error('La orden está cerrada.');
  const lines = state.orderItems.filter((i) => i.orderId === order.id);
  const selection = validateSelection(
    state,
    order.eventId,
    lines,
    order.status === 'pending' ? order.holdId : undefined,
    order.userId,
  );
  if (selection.some(({ ticketType }) => ticketType.currency !== order.currency))
    throw new Error('La moneda de la orden cambió.');
  const now = nowIso();
  order.status = 'paid';
  order.updatedAt = now;
  const user = state.users.find((u) => u.id === order.userId);
  for (const { item, ticketType } of selection) {
    if (item.seats?.length) ticketType.soldSeats = [...(ticketType.soldSeats ?? []), ...item.seats];
    ticketType.quantitySold += item.quantity;
    ticketType.updatedAt = now;

    for (let index = 0; index < item.quantity; index += 1) {
      const ticketId = createMockId('ticket');
      state.tickets.push({
        id: ticketId,
        seat: item.seats?.[index],
        orderId: order.id,
        eventId: order.eventId,
        ticketTypeId: item.ticketTypeId,
        userId: order.userId,
        holderName: order.buyerName ?? user?.name ?? 'Invitado Bolexa',
        holderEmail: order.buyerEmail ?? user?.email ?? 'invitado@bolexa.example.com',
        qrCode: `BLX-${ticketId.toUpperCase()}`,
        status: 'valid',
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  return state.tickets.filter((t) => t.orderId === order.id);
}
