import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
} from '@angular/core';
import { DemoTransition } from './core/auth/demo-transition';
import { MockDatabase } from './data-access/mock/mock-database';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly demo = inject(MockDatabase);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  protected readonly changingPage = computed(() => {
    const nav = this.router.currentNavigation();
    if (!nav) return false;
    const target = nav.finalUrl ?? nav.extractedUrl;
    return (
      target.root.children['primary']?.segments.map((s) => s.path).join('/') !==
      this.router
        .parseUrl(this.router.url)
        .root.children['primary']?.segments.map((s) => s.path)
        .join('/')
    );
  });
  constructor() {
    const router = this.router;
    let path: string | undefined;
    router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const next = event.urlAfterRedirects.split(/[?#]/)[0];
      const changed =
        path !== undefined &&
        (next !== path || router.currentNavigation()?.extras.info instanceof DemoTransition);
      path = next;
      if (
        !changed ||
        router.currentNavigation()?.trigger === 'popstate' ||
        event.urlAfterRedirects.includes('#')
      )
        return;
      const animate = !router.currentNavigation()?.extras.info;
      afterNextRender(
        () => {
          if (router.url !== event.urlAfterRedirects) return;
          this.focusContent(animate)?.ownerDocument.defaultView?.scrollTo?.(0, 0);
        },
        { injector: this.injector },
      );
    });
  }

  protected reload() {
    window.location.reload();
  }

  protected skip() {
    this.focusContent()?.scrollIntoView?.({ block: 'start' });
  }
  private focusContent(animate = false) {
    const target = this.host.nativeElement.querySelector('main');
    if (target) {
      if (animate) target.classList.add('page-enter');
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    return target;
  }
}
