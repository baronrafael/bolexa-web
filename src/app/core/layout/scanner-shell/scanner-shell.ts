import { ChangeDetectionStrategy, Component, inject, computed, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { scannerLabels } from '../../content/scanner-labels';

@Component({
  selector: 'app-scanner-shell',
  imports: [AccountMenu, RouterLink, RouterLinkActive, RouterOutlet],
  host: { '(window:offline)': 'online.set(false)', '(window:online)': 'online.set(true)' },
  templateUrl: './scanner-shell.html',
  styleUrl: './scanner-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScannerShell {
  protected readonly labels = scannerLabels.shell;
  private readonly route = inject(ActivatedRoute);
  protected readonly online = signal(navigator.onLine !== false);
  private readonly repo = inject(ScannerRepository);
  protected readonly saved = this.repo.persisted;
  protected readonly events = computed(() =>
    this.repo.changes().events.filter((event) => event.status === 'published'),
  );
  protected readonly active = computed(() => this.events().find((e) => e.id === this.eventId()));
  private readonly router = inject(Router);
  protected async changeEvent(select: HTMLSelectElement) {
    const segment = this.route.snapshot.firstChild?.url[2]?.path;
    const dest = ['/scan/events', select.value, ...(segment ? [segment] : [])];
    if (!(await this.router.navigate(dest))) select.value = this.eventId() ?? '';
  }
  protected readonly eventId = toSignal(
    inject(Router).events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => this.route.snapshot.firstChild?.paramMap.get('eventId')),
    ),
  );
  protected readonly navLinks = computed(() => {
    const labels = this.labels.links;
    const id = this.eventId();
    const links: { label: string; path: string }[] = [
      { label: labels.events, path: '/scan/events' },
    ];
    if (id) {
      const base = '/scan/events/' + encodeURIComponent(id);
      links.push(
        { label: labels.scanner, path: base + '/scanner' },
        { label: labels.attendees, path: base + '/attendees' },
        { label: labels.stats, path: base + '/stats' },
      );
    }
    return links;
  });
}
