import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Transfers } from '../../data-access/repositories/transfers';
import { Ticket } from '../../data-access/models';
import { formatDateEsVe } from '../../shared/formatting/formatters';

@Component({
  selector: 'app-ticket-invitations',
  imports: [RouterLink],
  templateUrl: './ticket-invitations.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketInvitations {
  readonly ticket = input<Ticket>();
  protected readonly transfers = inject(Transfers);
  protected readonly date = formatDateEsVe;
  protected readonly pending = computed(() =>
    this.transfers.recipients().find((u) => u.id === this.ticket()?.invitation?.recipientId),
  );
  protected readonly chosen = signal('');
  protected readonly feedback = signal('');
  protected readonly error = signal('');
  protected readonly accepted = signal('');
  protected invite(ticket: Ticket, recipient: string) {
    this.run(() => {
      this.transfers.invite(ticket.id, recipient);
      this.chosen.set('');
    }, 'Invitación creada.');
  }
  protected respond(id: string, invite: string, action: 'accept' | 'decline' | 'cancel') {
    this.run(
      () => {
        this.transfers.respond(id, invite, action);
        if (action === 'accept') this.accepted.set(id);
      },
      action === 'accept'
        ? 'Entrada aceptada. Tu nuevo QR está listo.'
        : action === 'cancel'
          ? 'Invitación cancelada.'
          : 'Invitación rechazada.',
    );
  }
  private run(action: () => void, message: string) {
    this.feedback.set('');
    this.error.set('');
    this.accepted.set('');
    try {
      action();
      this.feedback.set(message);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo actualizar la invitación.');
    }
  }
}
