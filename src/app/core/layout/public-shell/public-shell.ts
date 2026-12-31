import { NoticeIndex } from '../../../data-access/repositories/notice-index';
import { isOnSale } from '../../../data-access/event-availability';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { clearPublicMetadata, setPublicMetadata } from '../../content/public-metadata';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  DestroyRef,
  DOCUMENT,
  inject,
} from '@angular/core';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { DemoRoleSwitcher } from '../../auth/demo-role-switcher/demo-role-switcher';
import { MockAuth } from '../../auth/mock-auth';
import { appLabels } from '../../content/app-labels';
import { DemoControls } from '../../demo/demo-controls/demo-controls';

@Component({
  selector: 'app-public-shell',
  host: { '(window:offline)': 'online.set(false)', '(window:online)': 'online.set(true)' },
  imports: [DemoControls, DemoRoleSwitcher, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './public-shell.html',
  styleUrl: './public-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicShell {
  protected readonly inbox = inject(NoticeIndex);
  protected readonly labels = appLabels;
  protected readonly auth = inject(MockAuth);

  constructor() {
    const doc = inject(DOCUMENT);
    const database = inject(MockDatabase);
    const router = inject(Router);
    let previous: string | undefined;
    const sync = (url: string) => {
      const page = url.split(/[?#]/)[0].replace(/\/$/, '') || '/';
      if (page === previous) return;
      previous = page;
      const detail = page.startsWith('/events/');
      const selected = detail
        ? database.state().events.find((e) => '/events/' + e.slug === page && isOnSale(e))
        : undefined;
      if (detail && !selected) doc.title = 'Evento no disponible | Bolexa';
      setPublicMetadata(doc, page, selected);
    };
    sync(router.url);
    router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) sync(event.urlAfterRedirects);
    });
    inject(DestroyRef).onDestroy(() => clearPublicMetadata(doc));
  }

  private readonly route = inject(ActivatedRoute);
  protected readonly online = signal(
    typeof navigator === 'undefined' || navigator.onLine !== false,
  );
  private readonly current = toSignal(
    inject(Router).events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => this.route.snapshot.firstChild),
    ),
  );
  protected readonly walletOffline = computed(
    () => !this.online() && this.current()?.url[0]?.path === 'my-tickets',
  );
  protected readonly dock = computed(
    () =>
      this.auth.hasRole('consumer') &&
      !this.current()?.data['purchaseBar'] &&
      !this.walletOffline(),
  );
  protected readonly links = [
    { label: 'Inicio', path: '/', icon: 'M3 10 12 3l9 7v10H15v-7H9v7H3Z' },
    {
      label: 'Explorar',
      path: '/events',
      icon: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5L21 21',
    },
    {
      label: 'Entradas',
      path: '/my-tickets',
      icon: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM14 5v3m0 3v2m0 3v3',
    },
    {
      label: 'Favoritos',
      path: '/favorites',
      icon: 'M20.5 5.8a5.6 5.6 0 0 0-8.5.6 5.6 5.6 0 0 0-8.5-.6C-.7 10.3 4.5 16 12 21c7.5-5 12.7-10.7 8.5-15.2Z',
    },
    {
      label: 'Perfil',
      path: '/profile',
      icon: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a8 7 0 0 1 16 0v1',
    },
  ];
}
