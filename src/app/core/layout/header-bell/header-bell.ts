import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
@Component({
  selector: 'app-header-bell',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header-bell.html',
  styleUrl: './header-bell.scss',
})
export class HeaderBell {
  readonly count = input.required<number>();
  readonly path = input('/notifications');
  readonly description = input('sin leer');
}
