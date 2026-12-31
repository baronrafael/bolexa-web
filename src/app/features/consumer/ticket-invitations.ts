import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Transfers } from '../../data-access/repositories/transfers';
import { MockAuth } from '../../core/auth/mock-auth';
import { formatDateEsVe } from '../../shared/formatting/formatters';
import { injectFocusAfterRender } from '../../shared/ui/focus-after-render';

@Component({
  selector: 'app-ticket-invitations',
  imports: [RouterLink],
  templateUrl: './ticket-invitations.html',
  styleUrl: './ticket-invitations.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketInvitations {
  private readonly auth = inject(MockAuth);
  private readonly userId = computed(() => this.auth.currentUser().id);
  private readonly focus = injectFocusAfterRender();
  protected readonly transfers = inject(Transfers);
  protected readonly date = formatDateEsVe;
  protected readonly result = linkedSignal({
    source: this.userId,
    computation: (): { accepted?: string; error?: string } | null => null,
  });
  protected readonly busy = signal(false);
  protected async respond(id: string, invite: string, action: 'accept' | 'decline') {
    if (this.busy()) return;
    const user = this.userId();
    this.busy.set(true);
    try {
      await this.transfers.respond(id, invite, action);
      if (this.userId() !== user) return;
      this.result.set({ accepted: action === 'accept' ? id : undefined });
      this.focus(action === 'accept' ? '.result a' : '.result');
    } catch (error) {
      if (this.userId() !== user) return;
      this.result.set({
        error: error instanceof Error ? error.message : 'No se pudo actualizar la invitación.',
      });
      this.focus('[role=alert]');
    } finally {
      this.busy.set(false);
    }
  }
}
