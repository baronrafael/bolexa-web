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
import { DemoNavigation } from '../../auth/demo-navigation';
import { MockAuth } from '../../auth/mock-auth';
import { appLabels } from '../../content/app-labels';

interface DemoLink {
  role: 'consumer' | 'organizer' | 'scanner';
  label: string;
  path: string;
  queryParams?: { qr: string };
}

@Component({
  selector: 'app-demo-controls',

  templateUrl: './demo-controls.html',
  styleUrl: './demo-controls.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoControls {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly auth = inject(MockAuth);
  private readonly navigation = inject(DemoNavigation);

  protected readonly labels = appLabels.demo;
  protected readonly isOpen = signal(false);
  protected readonly confirming = signal(false);
  protected readonly copyFailed = signal(false);
  protected readonly copyDone = signal(false);
  protected readonly demoLinks: DemoLink[] = [
    { role: 'consumer', label: appLabels.demo.links.event, path: '/events/caracas-music-fest' },
    { role: 'consumer', label: appLabels.demo.links.tickets, path: '/my-tickets' },
    {
      role: 'scanner',
      label: appLabels.demo.links.scanner,
      path: '/scan/events/event-caracas-music-fest/scanner',
      queryParams: { qr: appLabels.demo.qrValue },
    },
    { role: 'organizer', label: appLabels.demo.links.dashboard, path: '/organizer/dashboard' },
  ];

  @HostListener('document:click', ['$event.target'])
  protected closeOnOutsideClick(target: EventTarget | null): void {
    if (target instanceof Node && this.elementRef.nativeElement.contains(target)) {
      return;
    }

    this.closeMenu();
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.closeMenu(true);
  }

  private readonly injector = inject(Injector);
  protected onBlur(event: FocusEvent) {
    if (
      event.relatedTarget instanceof Node &&
      !this.elementRef.nativeElement.contains(event.relatedTarget)
    )
      this.closeMenu();
  }
  protected toggleMenu(): void {
    this.isOpen.update((isOpen) => !isOpen);
    if (this.isOpen())
      afterNextRender(
        () =>
          this.elementRef.nativeElement
            .querySelector<HTMLButtonElement>('[role=dialog] button')
            ?.focus(),
        { injector: this.injector },
      );
  }

  protected closeMenu(restore = false): void {
    if (restore && this.isOpen()) this.elementRef.nativeElement.querySelector('button')?.focus();
    this.confirming.set(false);
    this.copyDone.set(false);
    this.copyFailed.set(false);
    this.isOpen.set(false);
  }

  protected openDemo(link: DemoLink): void {
    this.closeMenu();
    const user = this.auth.demoUsers().find((u) => u.role === link.role);
    if (user) void this.navigation.go(user.id, link.path, link.queryParams);
  }
  protected readonly scannerLink = this.demoLinks.find((link) => link.role === 'scanner')!;
  protected async copyQrCode(): Promise<void> {
    this.copyDone.set(false);
    this.copyFailed.set(false);
    try {
      await navigator.clipboard.writeText(this.labels.qrValue);
      if (this.isOpen()) this.copyDone.set(true);
    } catch {
      if (this.isOpen()) this.copyFailed.set(true);
    }
  }

  protected resetDemoData(): void {
    if (!this.confirming()) {
      this.confirming.set(true);
      return;
    }
    const buyer = this.auth.demoUsers().find((u) => u.role === 'consumer');
    this.closeMenu(true);
    if (buyer) void this.navigation.go(buyer.id, '/', undefined, true);
  }
}
