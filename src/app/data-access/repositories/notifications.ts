import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { OrderStatus } from '../models';
import { Transfers } from './transfers';
import { formatMoneyEsVe } from '../../shared/formatting/formatters';

const paymentLabels: Record<OrderStatus, string> = {
  paid: 'Pago confirmado',
  manual_review: 'Pago en revisión',
  pending: 'Pago pendiente',
  cancelled: 'Orden cancelada',
  failed: 'Pago fallido',
  refunded: 'Pago reembolsado',
  expired: 'Orden vencida',
};
interface Notice {
  id: string;
  title: string;
  event: string;
  message: string;
  date: string;
  link: string[];
  action: string;
}

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly auth = inject(MockAuth);
  private readonly db = inject(MockDatabase);
  private readonly transfers = inject(Transfers);
  readonly persisted = this.db.lastSavePersisted;
  readonly items = computed(() => {
    const user = this.auth.currentUser();
    if (user.role !== 'consumer') return [];
    const state = this.db.state();
    const read = new Set(state.readNotices?.[user.id]);
    const events = new Map(state.events.map((event) => [event.id, event.title]));
    const notices: Notice[] = [];
    for (const issue of state.incidents ?? []) {
      if (issue.userId !== user.id) continue;
      const step = issue.steps.at(-1)!;
      notices.push({
        id: 'case/' + issue.id + '/' + issue.steps.length,
        title:
          issue.status === 'resolved'
            ? 'Incidencia resuelta'
            : issue.status === 'review'
              ? 'Incidencia en revisión'
              : 'Incidencia abierta',
        event: 'Caso #' + issue.id.slice(0, 8),
        message:
          step.kind === 'renewed'
            ? 'Renovaste el código de tu entrada. El anterior dejó de funcionar.'
            : 'Actualización de tu caso en la demo.',
        date: step.at,
        link: ['/security/incidents', issue.id],
        action: 'Ver incidencia',
      });
    }
    for (const order of state.orders) {
      if (order.userId !== user.id) continue;
      notices.push({
        id: 'order/' + order.id + '/' + order.status,
        title: paymentLabels[order.status],
        event: events.get(order.eventId) ?? 'Compra',
        message: formatMoneyEsVe(order.total, order.currency) + ' · Orden ' + order.id,
        date: order.updatedAt,
        link: ['/checkout', order.eventId, 'confirmation', order.id],
        action: 'Ver orden',
      });
    }
    for (const update of state.buyerUpdates ?? []) {
      if (update.userId !== user.id) continue;
      notices.push({
        id: 'update/' + update.id,
        title: update.title,
        message: update.message,
        event: events.get(update.eventId) ?? 'Entrada',
        date: update.createdAt,
        link: ['/my-tickets'],
        action: 'Mis entradas',
      });
    }
    for (const invite of this.transfers.incoming()) {
      notices.push({
        id: 'invite/' + invite.invite,
        title: 'Invitación recibida',
        event: invite.title,
        message: invite.sender + ' te invita · ' + (invite.type ?? 'Entrada'),
        date: invite.createdAt,
        link: ['/my-tickets'],
        action: 'Responder',
      });
    }
    return notices
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .map((item) => ({ ...item, read: read.has(item.id) }));
  });
  readonly unread = computed(() => this.items().filter((n) => !n.read).length);
  markRead(id?: string) {
    this.db.refreshFromStorage();
    const userId = this.auth.currentUser().id;
    const items = this.items();
    if (!items.some((n) => !n.read && (id === undefined || n.id === id))) return;
    this.db.update((state) => {
      (state.readNotices ??= {})[userId] = items
        .filter((n) => n.read || id === undefined || id === n.id)
        .map((n) => n.id);
    });
  }
}
