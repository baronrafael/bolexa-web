import type { MockDatabaseState, User } from '../../data-access/models';
import { ticketState, transferable } from '../../data-access/ticket-state';

export interface BuyerScenario {
  user: User;
  label: string;
  detail: string;
  path: string;
  icon: 'pass' | 'search';
}

// Resolve from current ownership, not the original purchaser. An invitation
// needs a response even when its recipient already owns other tickets.
export function buyerScenario(
  state: MockDatabaseState,
  user: User,
  now = Date.now(),
): BuyerScenario {
  const option = (label: string, detail: string, path = '/my-tickets'): BuyerScenario => ({
    user,
    label,
    detail,
    path,
    icon: path === '/' ? 'search' : 'pass',
  });
  if (state.tickets.some((t) => t.invitation?.recipientId === user.id && transferable(state, t)))
    return option('Aceptar una entrada', 'Tienes una invitación pendiente.');
  const orders = state.orders.filter((o) => o.userId === user.id);
  if (orders.some((o) => o.status === 'manual_review' || o.status === 'pending'))
    return option(
      'Consultar mi pago',
      'Revisa el estado de tu compra.',
      '/my-tickets?vista=compras',
    );
  const owned = state.tickets.filter((t) => t.userId === user.id);
  if (
    owned.some(
      (t) =>
        t.listing &&
        ticketState(
          t,
          state.events.find((e) => e.id === t.eventId),
          now,
        ) === 'listed',
    )
  )
    return option('Gestionar mi reventa', 'Revisa tu publicación.', '/resale?vista=vender');
  const active = owned.filter(
    (t) =>
      ticketState(
        t,
        state.events.find((e) => e.id === t.eventId),
        now,
      ) === 'valid',
  );
  if (active.length) {
    const oneEvent = active.every((t) => t.eventId === active[0].eventId);
    const title = oneEvent
      ? state.events.find((e) => e.id === active[0].eventId)?.title
      : undefined;
    const summary = active.length === 1 ? 'Una entrada' : active.length + ' entradas';
    return option(
      'Mis próximas entradas',
      summary + (title ? ' para ' + title + '.' : ' para varios eventos.'),
    );
  }
  if (orders.length)
    return option('Mis compras', 'Consulta tus órdenes anteriores.', '/my-tickets?vista=compras');
  if (owned.length || state.ownershipChanges?.some((t) => t.from === user.id || t.to === user.id))
    return option('Mi historial', 'Revisa tus entradas anteriores.', '/my-tickets?vista=historial');
  return option('Mi primera compra', 'Empieza en la cartelera sin compras previas.', '/');
}
