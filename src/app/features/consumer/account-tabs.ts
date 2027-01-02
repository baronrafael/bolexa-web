import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'nav[appAccountTabs]',
  imports: [RouterLink],
  host: { '[class.badges]': 'badges()' },
  templateUrl: './account-tabs.html',
  styleUrl: './account-tabs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountTabs {
  readonly tabs = input.required<readonly { id: string; name: string; count: number }[]>({
    alias: 'appAccountTabs',
  });
  readonly current = input.required<string>();
  readonly badges = input(false);
}
