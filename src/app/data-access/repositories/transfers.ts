import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { ticketState } from '../ticket-state';
import { Ticket, MockDatabaseState } from '../models';

function available(state: MockDatabaseState, ticket: Ticket) {
  return (
    ticketState(
      ticket,
      state.events.find((e) => e.id === ticket.eventId),
      Date.now(),
    ) === 'valid' && state.orders.some((o) => o.id === ticket.orderId && o.status === 'paid')
  );
}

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
      if (t.invitation?.recipientId !== user.id || !available(state, t)) return [];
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
  hasIncoming(userId: string) {
    const state = this.db.state();
    return state.tickets.some((t) => t.invitation?.recipientId === userId && available(state, t));
  }
  ownsOrder(ticket: Ticket) {
    return this.db
      .state()
      .orders.some((o) => o.id === ticket.orderId && o.userId === this.auth.currentUser().id);
  }
  invite(ticketId: string, recipientId: string) {
    this.change(ticketId, (ticket, state, actor) => {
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
    this.change(ticketId, (ticket, state, actor) => {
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
        ticket.userId = actor;
        ticket.holderName = recipient.name;
        ticket.holderEmail = recipient.email;
        ticket.qrCode = 'BLX-' + crypto.randomUUID().toUpperCase();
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
    this.db.refreshFromStorage();
    const actor = this.auth.currentUser();
    this.db.update((state) => {
      const ticket = state.tickets.find((t) => t.id === id);
      if (actor.role !== 'consumer' || !ticket || !available(state, ticket))
        throw new Error('Solo se pueden transferir entradas pagadas, vigentes y sin usar.');
      update(ticket, state, actor.id);
      ticket.updatedAt = new Date().toISOString();
    });
  }
}
