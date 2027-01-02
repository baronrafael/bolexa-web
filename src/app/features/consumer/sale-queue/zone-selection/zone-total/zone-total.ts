import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';

@Component({
  selector: 'app-zone-total',
  imports: [RouterLink],
  templateUrl: './zone-total.html',
  styleUrl: './zone-total.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneTotal {
  readonly eventId = input.required<string>();
  readonly count = input.required<number>();
  readonly amount = input.required<string>();
  readonly changed = input.required<boolean>();
  readonly params = input.required<Params>();
  readonly pending = input(false);
  readonly caption = input('');
  readonly notice = input('');
  readonly summary = output<void>();
}
