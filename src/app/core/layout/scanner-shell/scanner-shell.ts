import { ChangeDetectionStrategy, Component, inject, computed } from '@angular/core';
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
import { DemoRoleSwitcher } from '../../auth/demo-role-switcher/demo-role-switcher';
import { scannerLabels } from '../../content/scanner-labels';
import { DemoControls } from '../../demo/demo-controls/demo-controls';

@Component({
  selector: 'app-scanner-shell',
  imports: [DemoControls, DemoRoleSwitcher, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './scanner-shell.html',
  styleUrl: './scanner-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScannerShell {
  protected readonly labels = scannerLabels.shell;
  private readonly route = inject(ActivatedRoute);
  private readonly eventId = toSignal(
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
