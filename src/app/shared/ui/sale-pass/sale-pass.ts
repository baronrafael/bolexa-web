import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.front]': 'front()' },
  selector: 'app-sale-pass',
  styleUrl: './sale-pass.scss',
  templateUrl: './sale-pass.html',
})
export class SalePass {
  readonly front = input.required<boolean>();
}
