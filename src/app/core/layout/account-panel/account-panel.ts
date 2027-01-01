import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MockAuth } from '../../auth/mock-auth';
import { DemoNavigation } from '../../auth/demo-navigation';

const profile = {
  title: 'Mi perfil',
  url: '/profile',
  icon: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21a7 7 0 0 1 14 0',
};
const links = [
  profile,
  {
    title: 'Mis entradas',
    url: '/my-tickets',
    icon: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM14 5v3m0 3v2m0 3v3',
  },
  {
    title: 'Historial de compras',
    url: '/my-tickets',
    vista: 'compras',
    icon: 'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6M9 13h6',
  },
  {
    title: 'Reventa de entradas',
    url: '/resale',
    vista: 'vender',
    icon: 'M3 8h18l-4-4m4 12H3l4 4',
  },
  {
    title: 'Centro de seguridad',
    url: '/security',
    icon: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8.5 11.5l2.5 2.5 4.5-5',
  },
  {
    title: 'Ayuda y soporte',
    url: '/security/new',
    icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3v.1',
  },
];
@Component({
  selector: 'app-account-panel',
  imports: [RouterLink],
  templateUrl: './account-panel.html',
  styleUrl: './account-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPanel {
  readonly dismiss = output<void>();
  protected readonly auth = inject(MockAuth);
  private readonly navigation = inject(DemoNavigation);
  protected readonly options: { title: string; url: string; icon: string; vista?: string }[] =
    this.auth.hasRole('consumer')
      ? links
      : [
          profile,
          {
            title: 'Ver cartelera',
            url: '/events',
            icon: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM22 22l-6.5-6.5',
          },
          {
            title: this.auth.hasRole('organizer') ? 'Mi panel' : 'Escáner',
            url: this.auth.defaultRouteForRole(this.auth.currentRole()),
            icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
          },
        ];
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => {
      el.nativeElement.querySelector('a')?.focus({ preventScroll: true });
    });
  }
  protected signOut() {
    this.dismiss.emit();
    void this.navigation.go('visitor', '/');
  }
}
