import { inject, Injectable } from '@angular/core';
import { Attendee, ScanResult, ScannerEventSummary } from '../models';
import { attendeeTicket, ticketState } from '../ticket-state';
import { MockDatabase, type UpdateDraft } from '../mock/mock-database';
import { clone, mockDelay, mockReadDelay, nowIso, createMockId } from '../mock/mock-helpers';

@Injectable({
  providedIn: 'root',
})
export class ScannerRepository {
  private readonly database = inject(MockDatabase);

  readonly changes = this.database.state;
  readonly persisted = this.database.lastSavePersisted;
  async listEvents(): Promise<ScannerEventSummary[]> {
    await mockReadDelay();

    const state = this.database.snapshot();

    return state.events
      .filter((event) => event.status === 'published')
      .map((event) => this.buildEventSummary(state, event.id));
  }

  async getEventSummary(eventId: string): Promise<ScannerEventSummary | null> {
    await mockReadDelay();

    const state = this.database.snapshot();
    const event = state.events.find(
      (candidate) => candidate.id === eventId && candidate.status === 'published',
    );

    return event ? this.buildEventSummary(state, event.id) : null;
  }

  async validateTicket(eventId: string, qrCode: string): Promise<ScanResult> {
    await mockDelay(120);

    await this.database.refreshFromStorage();
    return this.validateTicketSync(eventId, qrCode);
  }

  // Reuse the scanned code, even if a transfer has since issued a replacement.
  recheckPending(eventId: string, result: ScanResult | null): ScanResult | null {
    if (result?.status !== 'accepted' || result.checkedInAt || !result.ticket) return result;
    return this.validateTicketSync(eventId, result.ticket.qrCode);
  }

  async listAttendees(eventId: string): Promise<Attendee[]> {
    await mockReadDelay();

    const state = this.database.state();
    const types = new Map(state.ticketTypes.map((t) => [t.id, t]));
    const orders = new Map(state.orders.map((o) => [o.id, o]));
    const users = new Map(state.users.map((u) => [u.id, u]));
    return state.tickets
      .filter((ticket) => ticket.eventId === eventId)
      .map((ticket) => {
        const ticketType = types.get(ticket.ticketTypeId);
        const order = orders.get(ticket.orderId);
        const user = users.get(ticket.userId);

        if (!ticketType || !order || !user) {
          throw new Error(`Mock scanner attendee ${ticket.id} has invalid relationships.`);
        }

        return clone({ ticket: attendeeTicket(ticket), ticketType, order, user });
      });
  }

  async checkIn(eventId: string, qrCode: string, scannerUserId: string): Promise<ScanResult> {
    await mockDelay(120);

    return this.database.transaction((update) =>
      this.commitCheckIn(update, eventId, qrCode, scannerUserId),
    );
  }
  private commitCheckIn(
    update: UpdateDraft,
    eventId: string,
    qrCode: string,
    scannerUserId: string,
  ): ScanResult {
    if (
      !this.database
        .state()
        .users.some((user) => user.id === scannerUserId && user.role === 'scanner')
    ) {
      return { status: 'invalid_ticket', message: 'Se necesita un perfil de control de acceso.' };
    }
    const validation = this.validateTicketSync(eventId, qrCode);

    if (validation.status !== 'accepted' || !validation.ticket) {
      return validation;
    }

    const now = nowIso();

    update((state) => {
      const ticket = state.tickets.find((candidate) => candidate.id === validation.ticket?.id);

      if (!ticket || ticket.status !== 'valid') {
        return;
      }

      delete ticket.invitation;
      ticket.status = 'used';
      ticket.checkedInAt = now;
      ticket.updatedAt = now;
      state.checkIns.push({
        id: createMockId('checkin'),
        ticketId: ticket.id,
        eventId,
        scannerUserId,
        status: 'accepted',
        createdAt: now,
      });
    });

    return {
      ...validation,
      status: 'accepted',
      ticket: { ...validation.ticket, status: 'used', checkedInAt: now, updatedAt: now },
      message: 'Puede pasar. La entrada quedó marcada como usada.',
      checkedInAt: now,
    };
  }

  private validateTicketSync(eventId: string, qrCode: string): ScanResult {
    const state = this.database.state();
    const normalizedQrCode = qrCode.trim().toUpperCase();
    const ticket = state.tickets.find(
      (candidate) => candidate.qrCode.toUpperCase() === normalizedQrCode,
    );

    if (!normalizedQrCode || !ticket) {
      return {
        status: 'invalid_ticket',
        message: 'No encontramos una entrada con ese código QR.',
      };
    }

    const ticketType = state.ticketTypes.find((candidate) => candidate.id === ticket.ticketTypeId);

    if (ticket.eventId !== eventId) {
      return {
        status: 'wrong_event',
        message: 'Esta entrada pertenece a otro evento.',
      };
    }

    if (ticket.status === 'used') {
      return {
        status: 'already_used',
        message: 'Esta entrada ya se utilizó.',
        ticket: clone(ticket),
        ticketType: ticketType ? clone(ticketType) : undefined,
        holderName: ticket.holderName,
        checkedInAt: ticket.checkedInAt,
      };
    }

    if (ticket.status === 'cancelled' || ticket.status === 'refunded') {
      return {
        status: ticket.status,
        message:
          ticket.status === 'cancelled'
            ? 'Esta entrada fue cancelada.'
            : 'Esta entrada fue reembolsada.',
        ticket: clone(ticket),
        ticketType: ticketType ? clone(ticketType) : undefined,
        holderName: ticket.holderName,
      };
    }

    const event = state.events.find((e) => e.id === eventId);
    const eligibility = ticketState(ticket, event, Date.now());
    if (eligibility === 'listed')
      return {
        status: 'invalid_ticket',
        message: 'La entrada está en reventa. El titular debe retirarla antes de ingresar.',
      };
    if (eligibility !== 'valid' || event?.status !== 'published') {
      return {
        status: eligibility === 'cancelled' ? 'cancelled' : 'invalid_ticket',
        message:
          eligibility === 'expired'
            ? 'El evento ya finalizó.'
            : 'El evento no está disponible para el ingreso.',
      };
    }
    if (
      ticketType?.eventId !== eventId ||
      !state.orders.some(
        (order) =>
          order.id === ticket.orderId && order.eventId === eventId && order.status === 'paid',
      )
    ) {
      return {
        status: 'invalid_ticket',
        message: 'No se pudo verificar la compra de esta entrada.',
      };
    }
    return {
      status: 'accepted',
      message: 'Confirma el ingreso antes de permitir el paso.',
      ticket: clone(ticket),
      ticketType: ticketType ? clone(ticketType) : undefined,
      holderName: ticket.holderName,
    };
  }

  private buildEventSummary(
    state: ReturnType<MockDatabase['snapshot']>,
    eventId: string,
  ): ScannerEventSummary {
    const event = state.events.find((candidate) => candidate.id === eventId);

    if (!event) {
      throw new Error(`Mock scanner event ${eventId} does not exist.`);
    }

    const organizer = state.organizers.find((candidate) => candidate.id === event.organizerId);
    const venue = state.venues.find((candidate) => candidate.id === event.venueId);

    if (!organizer || !venue) {
      throw new Error(`Mock scanner event ${event.id} has invalid relationships.`);
    }

    const paid = new Set(
      state.orders
        .filter((order) => order.eventId === eventId && order.status === 'paid')
        .map((order) => order.id),
    );
    const tickets = state.tickets.filter(
      (ticket) =>
        ticket.eventId === eventId &&
        paid.has(ticket.orderId) &&
        (ticket.status === 'valid' || ticket.status === 'used'),
    );

    return clone({
      event,
      organizer,
      venue,
      ticketTypes: state.ticketTypes.filter((ticketType) => ticketType.eventId === event.id),
      totalTickets: tickets.length,
      checkedInTickets: tickets.filter((ticket) => ticket.status === 'used').length,
    });
  }
}
