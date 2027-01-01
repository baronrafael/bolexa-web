import { ChangeDetectionStrategy, Component, inject, signal, output } from '@angular/core';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { MockAuth } from '../../auth/mock-auth';
import { DemoNavigation } from '../../auth/demo-navigation';

@Component({
  selector: 'app-demo-controls',
  templateUrl: './demo-controls.html',
  styleUrl: './demo-controls.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoControls {
  private readonly database = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  private readonly navigation = inject(DemoNavigation);
  readonly resetDone = output<void>();
  protected readonly code = 'BLX-CMF-GEN-1001';
  protected readonly message = signal('');
  protected readonly resetting = signal(false);
  protected async copy() {
    try {
      await navigator.clipboard.writeText(this.code);
      this.message.set('Código copiado.');
    } catch {
      this.message.set('Selecciona el código para copiarlo manualmente.');
    }
  }
  protected scan() {
    const scanner = this.auth.demoUsers().find((u) => u.role === 'scanner');
    if (scanner)
      void this.navigation.go(
        scanner.id,
        '/scan/events/event-caracas-music-fest/scanner?qr=' + this.code,
        true,
      );
  }
  protected async reset(dialog: HTMLDialogElement) {
    if (this.resetting()) return;
    this.resetting.set(true);
    this.database.reset();
    this.auth.switchUser('visitor');
    const persisted = await this.database.whenSaved();
    this.message.set(
      persisted
        ? 'Demo reiniciada. Elige un rol para empezar.'
        : 'Se reinició esta pestaña. Revisa el almacenamiento del navegador.',
    );
    this.resetting.set(false);
    dialog.close();
    this.resetDone.emit();
  }
}
