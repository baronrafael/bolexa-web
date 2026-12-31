import { NoticeIndex } from '../../../data-access/repositories/notice-index';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
  afterNextRender,
  Injector,
} from '@angular/core';
import { DemoNavigation } from '../demo-navigation';
import { MockAuth } from '../mock-auth';
import { UserRole } from '../../../data-access/models';
import { appLabels } from '../../content/app-labels';

@Component({
  selector: 'app-demo-role-switcher',
  imports: [],
  templateUrl: './demo-role-switcher.html',
  styleUrl: './demo-role-switcher.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoRoleSwitcher {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly navigation = inject(DemoNavigation);

  protected readonly labels = appLabels;
  protected readonly auth = inject(MockAuth);
  protected readonly isOpen = signal(false);

  @HostListener('document:click', ['$event.target'])
  protected closeOnOutsideClick(target: EventTarget | null): void {
    if (target instanceof Node && this.elementRef.nativeElement.contains(target)) {
      return;
    }

    this.closeMenu();
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    if (this.isOpen()) this.elementRef.nativeElement.querySelector('button')?.focus();
    this.closeMenu();
  }

  protected roleLabel(role: UserRole): string {
    return this.labels.auth.roleLabels[role];
  }

  private readonly injector = inject(Injector);
  protected onBlur(event: FocusEvent) {
    if (
      event.relatedTarget instanceof Node &&
      !this.elementRef.nativeElement.contains(event.relatedTarget)
    )
      this.closeMenu();
  }
  protected move(event: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (!this.isOpen()) {
      this.toggleMenu(event.key === 'ArrowUp' || event.key === 'End');
      return;
    }
    const items = Array.from(
      this.elementRef.nativeElement.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]'),
    );
    const i = items.indexOf(event.target as HTMLButtonElement);
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (i + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
    items[index]?.focus();
  }
  protected toggleMenu(last = false): void {
    this.isOpen.update((isOpen) => !isOpen);
    if (this.isOpen())
      afterNextRender(
        () => {
          const items =
            this.elementRef.nativeElement.querySelectorAll<HTMLButtonElement>(
              '[role=menuitemradio]',
            );
          items[last ? items.length - 1 : 0]?.focus();
        },
        { injector: this.injector },
      );
  }

  protected closeMenu(): void {
    this.isOpen.set(false);
  }

  protected readonly notices = inject(NoticeIndex);
  protected switchUser(userId: string): void {
    const user = this.auth.demoUsers().find((candidate) => candidate.id === userId);

    if (!user) {
      return;
    }

    this.closeMenu();
    const inbox = user.role === 'consumer' && this.notices.hasIncoming(userId);
    void this.navigation.go(
      userId,
      inbox ? '/my-tickets' : this.auth.defaultRouteForRole(user.role),
    );
  }
}
