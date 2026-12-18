import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Notifications } from '../../data-access/repositories/notifications';
import { formatDateEsVe } from '../../shared/formatting/formatters';

@Component({
  selector: 'app-notifications',
  imports: [RouterLink],
  templateUrl: './notifications.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationCenter {
  protected readonly inbox = inject(Notifications);
  protected readonly date = formatDateEsVe;
  protected readonly onlyUnread = signal(false);
  protected readonly visible = computed(() =>
    this.inbox.items().filter((item) => !this.onlyUnread() || !item.read),
  );
}
