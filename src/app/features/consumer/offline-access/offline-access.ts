import { afterNextRender, ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { WalletAccess } from '../wallet-access';

@Component({
  selector: 'app-offline-access',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './offline-access.html',
  styleUrl: './offline-access.scss',
})
export class OfflineAccess {
  protected readonly access = inject(WalletAccess);
  constructor() {
    afterNextRender(() => {
      void this.access.prepare();
    });
  }
}
