import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
} from '@angular/core';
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  constructor() {
    const router = inject(Router);
    let path: string | undefined;
    router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const next = event.urlAfterRedirects.split(/[?#]/)[0];
      const changed = path !== undefined && next !== path;
      path = next;
      if (
        !changed ||
        router.currentNavigation()?.trigger === 'popstate' ||
        event.urlAfterRedirects.includes('#')
      )
        return;
      afterNextRender(
        () => {
          if (router.url !== event.urlAfterRedirects) return;
          this.focusContent()?.ownerDocument.defaultView?.scrollTo?.(0, 0);
        },
        { injector: this.injector },
      );
    });
  }
  protected skip() {
    this.focusContent()?.scrollIntoView?.({ block: 'start' });
  }
  private focusContent() {
    const target = this.host.nativeElement.querySelector('main');
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    return target;
  }
}
