import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, ResolveEnd, Router } from '@angular/router';
import { MockAuth } from './mock-auth';
import { MockDatabase } from '../../data-access/mock/mock-database';

export class DemoTransition {
  constructor(
    readonly userId: string,
    readonly reset = false,
  ) {}
}

@Injectable({ providedIn: 'root' })
export class DemoNavigation {
  private readonly auth = inject(MockAuth);
  private readonly router = inject(Router);
  private readonly db = inject(MockDatabase);
  private appliedNavigationId = 0;
  constructor() {
    // Wait for unsaved-change guards before changing the active profile.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      // Reusing the current route can skip the resolver phase.
      if (
        !(event instanceof ResolveEnd || event instanceof NavigationEnd) ||
        event.id === this.appliedNavigationId
      )
        return;
      const info = this.router.currentNavigation()?.extras.info;
      if (!(info instanceof DemoTransition)) return;
      this.appliedNavigationId = event.id;
      if (info.reset) {
        this.db.reset();
        this.auth.resetDemoUser();
      } else this.auth.switchUser(info.userId);
    });
  }
  go(userId: string, path: string, queryParams?: { qr: string }, reset = false) {
    // A reset on the home route needs a fresh catalog instead of reusing the loaded carousel.
    const destination = reset && this.router.url.split(/[?#]/)[0] === '/' ? '/events' : path;
    return this.router.navigate([destination], {
      queryParams,
      info: new DemoTransition(userId, reset),
      onSameUrlNavigation: 'reload',
    });
  }
}
