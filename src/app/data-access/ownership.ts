import type { MockDatabaseState, OwnershipChange, Ticket } from './models';

function ticketInfo(state: MockDatabaseState, ticket: Ticket) {
  const title = state.events.find((e) => e.id === ticket.eventId)?.title ?? 'Evento';
  const type = state.ticketTypes.find((t) => t.id === ticket.ticketTypeId)?.name ?? 'Entrada';
  const section = ticket.seat ? type + ' · Butaca ' + ticket.seat : type;
  return { title, section, name: [title, section, ticket.id].join(' · ') };
}

export function canViewHistory(state: MockDatabaseState, ticket: Ticket, userId: string) {
  return (
    ticket.userId === userId ||
    state.orders.some((o) => o.id === ticket.orderId && o.userId === userId) ||
    !!state.ownershipChanges?.some(
      (change) => change.ticketId === ticket.id && (change.from === userId || change.to === userId),
    )
  );
}

interface Movement {
  at: string;
  label: string;
  sale?: Extract<OwnershipChange['source'], { kind: 'resale' }>;
}

export function ownershipHistory(state: MockDatabaseState, userId: string) {
  const orders = new Map(state.orders.map((o) => [o.id, o.userId]));
  const records = new Map<string, OwnershipChange[]>();
  for (const change of state.ownershipChanges ?? []) {
    const rows = records.get(change.ticketId);
    if (rows) rows.push(change);
    else records.set(change.ticketId, [change]);
  }
  return state.tickets
    .flatMap((ticket) => {
      const original = orders.get(ticket.orderId);
      const current = ticket.userId === userId;
      const changes = records.get(ticket.id) ?? [];
      const involved = changes.filter((c) => c.from === userId || c.to === userId);
      if (!current && original !== userId && !involved.length) return [];
      // Earlier demo versions did not save handovers. Never infer a missing sale or its date.
      const partial = original !== (changes[0]?.from ?? ticket.userId);
      const movements: Movement[] = [
        {
          at: ticket.createdAt,
          label: original === userId ? 'Recibiste la entrada original' : 'Entrada emitida',
        },
      ];
      for (const change of changes) {
        const sent = change.from === userId;
        const received = change.to === userId;
        if (!sent && !received) {
          if (current) movements.push({ at: change.at, label: 'Cambio de titular anterior' });
          continue;
        }
        const sale = change.source.kind === 'resale' ? change.source : undefined;
        movements.push({
          at: change.at,
          label: sale
            ? sent
              ? 'Vendiste la entrada'
              : 'Compraste en reventa'
            : sent
              ? 'Transferiste la entrada'
              : 'Aceptaste una invitación',
          sale,
        });
      }
      return [{ id: ticket.id, ...ticketInfo(state, ticket), current, partial, movements }];
    })
    .sort((a, b) => Date.parse(b.movements.at(-1)!.at) - Date.parse(a.movements.at(-1)!.at));
}
