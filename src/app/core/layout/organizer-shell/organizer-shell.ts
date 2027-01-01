import { OrganizerEventSubnav } from './organizer-event-subnav/organizer-event-subnav';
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
import { AccountMenu } from '../account-menu/account-menu';
import { HeaderBell } from '../header-bell/header-bell';
import { appLabels } from '../../content/app-labels';

@Component({
  selector: 'app-organizer-shell',
  imports: [
    OrganizerEventSubnav,
    AccountMenu,
    HeaderBell,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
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
  protected readonly pending = computed(() =>
    this.repo
      .pendingPayments(this.auth.currentOrganizerId() ?? '')
      .reduce((sum, event) => sum + event.count, 0),
  );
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
  protected async changeEvent(chooser: HTMLSelectElement) {
    const id = chooser.value;
    const current = this.context();
    if (current?.id) {
      const segment = current.segment;
      if (!(await this.router.navigate(['/organizer/events', id, ...(segment ? [segment] : [])])))
        chooser.value = this.selected();
    } else {
      this.selected.set(id);
    }
  }
}
