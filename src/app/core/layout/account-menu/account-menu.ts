import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AccountPanel } from '../account-panel/account-panel';
import { MockAuth } from '../../auth/mock-auth';
import { appLabels } from '../../content/app-labels';

@Component({
  selector: 'app-account-menu',
  imports: [AccountPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './account-menu.html',
  styleUrl: './account-menu.scss',
  host: {
    '(document:click)': 'outside($event.target)',
    '(focusout)': 'outside($event.relatedTarget)',
    '(keydown.escape)': 'close(true)',
  },
})
export class AccountMenu {
  protected readonly auth = inject(MockAuth);
  protected readonly roles = appLabels.auth.roleLabels;
  protected readonly open = signal(false);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected toggle() {
    if (this.auth.hasRole('visitor')) {
      void this.router.navigate(['/demo'], { info: this.router.url });
      return;
    }
    this.open.update((value) => !value);
  }
  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) this.close();
    });
  }
  protected outside(node: EventTarget | null) {
    if (this.open() && node instanceof Node && !this.el.nativeElement.contains(node)) this.close();
  }
  protected close(restore = false) {
    if (!this.open()) return;
    this.open.set(false);
    if (restore) this.el.nativeElement.querySelector('button')?.focus();
  }
}
