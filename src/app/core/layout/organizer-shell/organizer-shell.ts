import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { MockAuth } from '../../auth/mock-auth';
import { OrganizerRepository } from '../../../data-access/repositories/organizer-repository';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import {
  ActivatedRoute,
  Router,
  NavigationEnd,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { DemoRoleSwitcher } from '../../auth/demo-role-switcher/demo-role-switcher';
import { appLabels } from '../../content/app-labels';
import { DemoControls } from '../../demo/demo-controls/demo-controls';

@Component({
  selector: 'app-organizer-shell',
  imports: [DemoControls, DemoRoleSwitcher, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './organizer-shell.html',
  styleUrl: './organizer-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerShell {
  protected readonly labels = appLabels;
  private readonly auth = inject(MockAuth);
  private readonly repo = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly name = computed(() => this.auth.currentUser().name);
  protected readonly events = computed(() =>
    this.repo.navigationEvents(this.auth.currentOrganizerId() ?? ''),
  );
  protected readonly context = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => {
        const child = this.route.snapshot.firstChild;
        return { id: child?.paramMap.get('eventId'), segment: child?.url[2]?.path };
      }),
    ),
  );
  protected readonly selected = linkedSignal({
    source: () => ({ context: this.context(), events: this.events() }),
    computation: ({ context, events }, previous: { value: string } | undefined) => {
      const candidate = context?.id ?? previous?.value;
      return events.find((event) => event.id === candidate)?.id ?? events[0]?.id ?? '';
    },
  });
  protected readonly operations = [
    { label: 'Órdenes', segment: 'orders', icon: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6' },
    {
      label: 'Asistentes',
      segment: 'attendees',
      icon: 'M3 21v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M16 4a4 4 0 0 1 0 7m1 3q5 0 5 7',
    },
    { label: 'Reportes', segment: 'reports', icon: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8' },
  ];
  protected async changeEvent(chooser: HTMLSelectElement) {
    const id = chooser.value;
    const current = this.context();
    if (current?.id) {
      const segment =
        current.segment === 'ticket-types'
          ? current.segment
          : this.operations.find((op) => op.segment === current.segment)?.segment;
      if (!(await this.router.navigate(['/organizer/events', id, ...(segment ? [segment] : [])])))
        chooser.value = this.selected();
    } else {
      this.selected.set(id);
    }
  }
}
