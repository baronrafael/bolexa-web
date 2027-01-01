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
import { AccountMenu } from '../account-menu/account-menu';
import { HeaderBell } from '../header-bell/header-bell';
import { MockAuth } from '../../auth/mock-auth';
import { appLabels } from '../../content/app-labels';

@Component({
  selector: 'app-public-shell',
  host: { '(window:offline)': 'online.set(false)', '(window:online)': 'online.set(true)' },
  imports: [AccountMenu, HeaderBell, RouterLink, RouterLinkActive, RouterOutlet],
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
    { label: 'Inicio', path: '/', icon: 'home' },
    { label: 'Explorar', path: '/events', icon: 'search' },
    { label: 'Entradas', path: '/my-tickets', icon: 'tickets' },
    { label: 'Favoritos', path: '/favorites', icon: 'heart' },
    { label: 'Perfil', path: '/profile', icon: 'person' },
  ];
}
