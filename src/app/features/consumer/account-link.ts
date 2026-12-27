import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const icons = {
  transfer:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM15 10h7m-3-3 3 3-3 3',
  report: 'M20 11a8 8 0 0 1-8 8H8l-5 3 1.5-6A8.5 8.5 0 1 1 20 11ZM12 7v5m0 3h.01',
  tickets: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM14 5v3m0 3v2m0 3v3',
  purchases: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6',
  security: 'm12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8 12l3 3 5-6',
  resale: 'M3 7h17l-5-5M21 17H4l5 5',
  sell: 'M4 9h4l12-5v15l-12-5H4a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2ZM7 14l2 6h3l-2-5M8 9v5',
};

@Component({
  selector: 'a[appAccountLink],button[appAccountLink]',
  templateUrl: './account-link.html',
  styleUrl: './account-link.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountLink {
  readonly icon = input.required<keyof typeof icons>({ alias: 'appAccountLink' });
  readonly description = input<string>();
  protected readonly icons = icons;
}
