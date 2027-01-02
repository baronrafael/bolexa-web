import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-empty-wallet',
  styleUrl: './empty-wallet.scss',
  templateUrl: './empty-wallet.html',
})
export class EmptyWallet {
  readonly online = input(true);
  readonly purchases = input(false);
}
