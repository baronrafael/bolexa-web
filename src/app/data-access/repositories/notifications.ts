import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import type { OrderStatus, PaymentMethod, IncidentStep, Currency } from '../models';
import { NoticeIndex } from './notice-index';

const paymentLabels: Record<OrderStatus, string> = {
  paid: 'Pago confirmado',
  manual_review: 'Pago en revisión',
  pending: 'Pago pendiente',
  cancelled: 'Orden cancelada',
  failed: 'Pago fallido',
  refunded: 'Pago reembolsado',
  expired: 'Orden vencida',
};
type Notice = {
  id: string;
  title: string;
  event: string;
  date: string;
  link: string[];
  query?: { recibo: string };
  action: string;
} & (
  | { kind: 'case'; step: IncidentStep['kind']; message?: never }
  | {
      kind: 'payment';
      order: { id: string; method?: PaymentMethod; total: number; currency: Currency };
      message?: never;
    }
  | { kind: 'invite' | 'update'; message: string }
);

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly auth = inject(MockAuth);
  private readonly db = inject(MockDatabase);
  private readonly index = inject(NoticeIndex);
  readonly persisted = this.db.lastSavePersisted;
  readonly items = computed(() => {
    const state = this.db.state();
    const events = new Map(state.events.map((event) => [event.id, event.title]));
    const notices: (Notice & { read: boolean })[] = [];
    for (const row of this.index.rows()) {
      const { id, read } = row;
      if ('issue' in row) {
        const { issue } = row;
        const step = issue.steps.at(-1)!;
        notices.push({
          kind: 'case',
          id,
          read,
          title:
            issue.status === 'resolved'
              ? 'Incidencia resuelta'
              : issue.status === 'review'
                ? 'Incidencia en revisión'
                : 'Incidencia abierta',
          event: 'Caso #' + issue.id.slice(0, 8),
          step: step.kind,
          date: step.at,
          link: ['/security/incidents', issue.id],
          action: 'Ver incidencia',
        });
      } else if ('order' in row) {
        const { order } = row;
        notices.push({
          kind: 'payment',
          id,
          read,
          title: order.paymentCheckPending
            ? 'Reserva vencida · Pago por verificar'
            : paymentLabels[order.status],
          event: events.get(order.eventId) ?? 'Compra',
          order: {
            id: order.id,
            method: order.paymentMethod,
            total: order.total,
            currency: order.currency,
          },
          date: order.updatedAt,
          link: ['/checkout', order.eventId, 'confirmation', order.id],
          action: 'Ver orden',
        });
      } else if ('update' in row) {
        const { update } = row;
        notices.push({
          kind: 'update',
          id,
          read,
          title: update.title,
          message: update.message,
          event: events.get(update.eventId) ?? 'Entrada',
          date: update.createdAt,
          link: update.resale ? ['/resale'] : ['/my-tickets'],
          query: update.resale ? { recibo: update.id } : undefined,
          action: update.resale ? 'Ver recibo' : 'Mis entradas',
        });
      } else {
        const { invite } = row;
        const sender = state.users.find((u) => u.id === invite.userId)?.name;
        const type = state.ticketTypes.find((t) => t.id === invite.ticketTypeId)?.name;
        notices.push({
          kind: 'invite',
          id,
          read,
          title: 'Invitación recibida',
          event: events.get(invite.eventId) ?? 'Entrada',
          message: sender + ' te invita · ' + (type ?? 'Entrada'),
          date: invite.updatedAt,
          link: ['/my-tickets'],
          action: 'Responder',
        });
      }
    }
    return notices.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  });
  readonly unread = this.index.unread;
  markRead(id?: string) {
    const userId = this.auth.currentUser().id;
    const items = this.items();
    if (!items.some((n) => !n.read && (id === undefined || n.id === id))) return;
    const read = items.filter((n) => id === undefined || id === n.id).map((n) => n.id);
    return this.db.modify((state) => {
      const notices = (state.readNotices ??= {});
      notices[userId] = [...new Set([...(notices[userId] ?? []), ...read])];
    });
  }
}
