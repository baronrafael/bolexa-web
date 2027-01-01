import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, ResolveEnd, Router } from '@angular/router';
import { MockAuth } from './mock-auth';
import { DemoTransition } from './demo-transition';

@Injectable({ providedIn: 'root' })
export class DemoNavigation {
  private readonly auth = inject(MockAuth);
  private readonly router = inject(Router);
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
      this.auth.switchUser(info.userId);
    });
  }

  go(userId: string, path: string, replaceUrl = false) {
    if (
      !this.auth.demo ||
      (userId !== 'visitor' && !this.auth.demoUsers().some((u) => u.id === userId))
    )
      return Promise.resolve(false);
    return this.router.navigateByUrl(path, {
      info: new DemoTransition(userId),
      onSameUrlNavigation: 'reload',
      replaceUrl,
    });
  }
}
