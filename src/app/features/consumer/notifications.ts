import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { injectFocusAfterRender } from '../../shared/ui/focus-after-render';
import { EmptyState } from '../../shared/ui/page-states';
import { appLabels } from '../../core/content/app-labels';
import { RouterLink } from '@angular/router';
import { Notifications } from '../../data-access/repositories/notifications';
import type { IncidentStep } from '../../data-access/models';
import { formatDateEsVe, formatMoneyEsVe } from '../../shared/formatting/formatters';

@Component({
  selector: 'app-notifications',
  imports: [RouterLink, EmptyState],
  styleUrl: './notifications.scss',
  templateUrl: './notifications.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationCenter {
  protected readonly inbox = inject(Notifications);
  private readonly focus = injectFocusAfterRender();
  protected readonly methods = appLabels.checkout.paymentMethods;
  protected readonly date = formatDateEsVe;
  protected readonly money = formatMoneyEsVe;
  protected readonly incidentMessages: Record<IncidentStep['kind'], string> = {
    opened: 'Guardaste un caso en este navegador.',
    review: 'Iniciaste la revisión del caso.',
    reopened: 'Reabriste el caso.',
    renewed: 'Renovaste el código de tu entrada. El anterior dejó de funcionar.',
    note: 'Guardaste una nota en la actividad del caso.',
    resolved: 'Marcaste el caso como resuelto.',
  };
  protected readonly icons = {
    payment: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h4',
    case: 'm12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM12 8v4m0 4v.01',
    invite: 'M3 17v-3h13M11 9l5 5-5 5M4 10V5h16v14h-2',
    update: 'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16M8 14h3',
  };
  protected readonly onlyUnread = signal(false);
  protected readonly visible = computed(() =>
    this.inbox.items().filter((item) => !this.onlyUnread() || !item.read),
  );
  protected showAll() {
    this.onlyUnread.set(false);
    this.focus('.filters [aria-pressed=true]');
  }
  protected async markRead(id?: string, index = 0) {
    await this.inbox.markRead(id);
    const count = this.visible().length;
    if (!count) {
      this.focus('.show-all');
      return;
    }
    const next = Math.min(index, count - 1);
    this.focus(`article[data-index="${next}"] ${this.onlyUnread() ? 'button' : 'a'}`);
  }
}
