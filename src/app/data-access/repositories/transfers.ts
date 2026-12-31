import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { assignHolder, transferable } from '../ticket-state';
import { Ticket, MockDatabaseState } from '../models';

@Injectable({ providedIn: 'root' })
export class Transfers {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  readonly persisted = this.db.lastSavePersisted;
  readonly recipients = computed(() =>
    this.auth
      .demoUsers()
      .filter((u) => u.role === 'consumer' && u.id !== this.auth.currentUser().id),
  );
  readonly incoming = computed(() => {
    const state = this.db.state(),
      user = this.auth.currentUser();
    if (user.role !== 'consumer') return [];
    return state.tickets.flatMap((t) => {
      if (t.invitation?.recipientId !== user.id || !transferable(state, t)) return [];
      const event = state.events.find((e) => e.id === t.eventId)!;
      return [
        {
          id: t.id,
          invite: t.invitation.id,
          createdAt: t.updatedAt,
          title: event.title,
          date: event.startsAt,
          sender: state.users.find((u) => u.id === t.userId)?.name,
          type: state.ticketTypes.find((type) => type.id === t.ticketTypeId)?.name,
          seat: t.seat,
        },
      ];
    });
  });
  ownsOrder(ticket: Ticket) {
    return this.db
      .state()
      .orders.some((o) => o.id === ticket.orderId && o.userId === this.auth.currentUser().id);
  }
  invite(ticketId: string, recipientId: string) {
    return this.change(ticketId, (ticket, state, actor) => {
      if (
        ticket.userId !== actor ||
        ticket.invitation ||
        recipientId === actor ||
        !state.users.some((u) => u.id === recipientId && u.role === 'consumer')
      )
        throw new Error('Elige otra cuenta de comprador o revisa la invitación pendiente.');
      ticket.invitation = { id: crypto.randomUUID(), recipientId };
    });
  }
  respond(ticketId: string, invitationId: string, action: 'accept' | 'decline' | 'cancel') {
    return this.change(ticketId, (ticket, state, actor) => {
      const senderId = ticket.userId;
      const invitation = ticket.invitation;
      if (
        !invitation ||
        invitation.id !== invitationId ||
        (action === 'cancel' ? ticket.userId : invitation.recipientId) !== actor
      )
        throw new Error('La invitación ya no está disponible para esta cuenta.');
      if (action === 'accept') {
        const recipient = state.users.find((u) => u.id === actor)!;
        assignHolder(state, ticket, recipient, { kind: 'transfer' });
      }
      if (action !== 'cancel') {
        (state.buyerUpdates ??= []).push({
          id: invitation.id,
          userId: senderId,
          eventId: ticket.eventId,
          createdAt: new Date().toISOString(),
          title: action === 'accept' ? 'Invitación aceptada' : 'Invitación rechazada',
          message:
            action === 'accept'
              ? 'La entrada cambió de titular. Tu QR anterior ya no funciona.'
              : 'La entrada sigue en tu cuenta.',
        });
      }
      delete ticket.invitation;
    });
  }
  private change(id: string, update: (t: Ticket, s: MockDatabaseState, user: string) => void) {
    const userId = this.auth.currentUser().id;
    return this.db.modify((state) => {
      const actor = this.auth.currentUser();
      if (actor.id !== userId) throw new Error('La cuenta cambió. Revisa tus entradas.');
      const ticket = state.tickets.find((t) => t.id === id);
      if (actor.role !== 'consumer' || !ticket || !transferable(state, ticket))
        throw new Error('Solo se pueden transferir entradas pagadas, vigentes y sin usar.');
      update(ticket, state, actor.id);
      ticket.updatedAt = new Date().toISOString();
    });
  }
}
