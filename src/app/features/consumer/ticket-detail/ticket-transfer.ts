import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  viewChild,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { TicketListItemReadModel } from '../../../data-access/repositories/tickets-repository';
import { Transfers } from '../../../data-access/repositories/transfers';
import type { TicketPosition } from '../../../shared/ui/qr-ticket-card/ticket-pager';
import { AccountLink } from '../account-link';

@Component({
  selector: 'app-ticket-transfer',
  imports: [AccountLink],
  templateUrl: './ticket-transfer.html',
  styleUrl: './ticket-transfer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketTransfer {
  readonly item = input.required<TicketListItemReadModel>();
  readonly position = input<TicketPosition | null>(null);
  readonly changed = output<'invite' | 'cancel'>();
  protected readonly transfers = inject(Transfers);
  protected readonly triggerButton = viewChild('trigger', { read: ElementRef<HTMLButtonElement> });
  protected readonly chosen = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly pending = computed(() =>
    this.transfers
      .recipients()
      .find((user) => user.id === this.item().ticket.invitation?.recipientId),
  );

  protected open(dialog: HTMLDialogElement) {
    this.chosen.set('');
    this.error.set('');
    dialog.showModal();
  }
  protected async invite(dialog: HTMLDialogElement) {
    if (!this.chosen() || this.busy()) return;
    this.busy.set(true);
    try {
      await this.transfers.invite(this.item().ticket.id, this.chosen());
      dialog.close();
      this.changed.emit('invite');
    } catch (error) {
      this.failed(error);
    } finally {
      this.busy.set(false);
    }
  }
  protected async cancel(inviteId: string) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.transfers.respond(this.item().ticket.id, inviteId, 'cancel');
      this.changed.emit('cancel');
    } catch (error) {
      this.failed(error);
    } finally {
      this.busy.set(false);
    }
  }
  private failed(error: unknown) {
    this.error.set(error instanceof Error ? error.message : 'No se pudo actualizar la invitación.');
  }
}
