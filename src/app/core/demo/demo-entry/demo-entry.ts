import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { MockAuth } from '../../auth/mock-auth';
import { canPreload } from '../../navigation/purchase-pages';
import { DemoNavigation } from '../../auth/demo-navigation';
import { DemoControls } from '../demo-controls/demo-controls';
import { buyerScenario } from '../buyer-scenarios';

@Component({
  selector: 'app-demo-entry',
  imports: [DemoControls],
  templateUrl: './demo-entry.html',
  styleUrl: './demo-entry.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(keydown.escape)': 'showBuyers(false)' },
})
export class DemoEntry {
  private readonly router = inject(Router);
  private readonly navigation = inject(DemoNavigation);
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(MockAuth);
  private readonly data = inject(MockDatabase);
  private readonly info = this.router.currentNavigation()?.extras.info;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly choosing = signal(
    this.info === 'buyers' || (this.auth.hasRole('visitor') && typeof this.info === 'string'),
  );
  protected readonly busy = signal(false);
  protected readonly accounts = computed(() =>
    this.auth
      .demoUsers()
      .filter((u) => u.role === 'consumer')
      .map((user) => buyerScenario(this.data.state(), user))
      .sort((a, b) => Number(b.icon === 'search') - Number(a.icon === 'search')),
  );
  protected readonly staff = computed(() =>
    [
      {
        role: 'organizer' as const,
        label: 'Organizador',
        help: 'Crea eventos y revisa tus ventas.',
        icon: 'staff',
      },
      {
        role: 'scanner' as const,
        label: 'Personal de acceso',
        help: 'Escanea y valida entradas en la puerta.',
        icon: 'scan',
      },
    ].map((item) => ({ ...item, user: this.auth.demoUsers().find((u) => u.role === item.role) })),
  );
  protected showBuyers(on: boolean) {
    if (on === this.choosing()) return;
    this.choosing.set(on);
    if (on && this.accounts().some((account) => account.path === '/')) this.prepareHome();
    this.heading().nativeElement.focus();
  }
  protected prepareHome() {
    if (canPreload()) this.document.dispatchEvent(new Event('bolexa:prepare-home'));
  }
  protected async enter(id: string, path: string) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const destination =
        this.auth.hasRole('visitor') &&
        typeof this.info === 'string' &&
        /^\/events(?:\/|\?|$)/.test(this.info) &&
        this.accounts().some((item) => item.user.id === id)
          ? this.info
          : path;
      await this.navigation.go(id, destination, true);
    } finally {
      this.busy.set(false);
    }
  }
  protected staffHome(role: 'organizer' | 'scanner') {
    return this.auth.defaultRouteForRole(role);
  }
}
