import { ChangeDetectionStrategy, Component, input, linkedSignal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { organizerLabels } from '../../../content/organizer-labels';

@Component({
  selector: 'app-organizer-event-subnav',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './organizer-event-subnav.html',
  styleUrl: './organizer-event-subnav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerEventSubnav {
  readonly eventId = input.required<string>();

  protected readonly expanded = linkedSignal({
    source: this.eventId,
    computation: () => false as boolean,
  });
  protected readonly icons: Record<string, string> = {
    '': 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    edit: 'M16 4l4 4M4 16l-1 5 5-1L21 7a2.8 2.8 0 0 0-4-4z',
    'ticket-types': 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 5v3m0 3v2m0 3v3',
    orders: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6',
    attendees:
      'M3 21v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M16 4a4 4 0 0 1 0 7m1 3q5 0 5 2 5 5v2',
    reports: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  };
  protected readonly labels = organizerLabels.organizerEventSubnav;

  protected linkFor(segment: string): unknown[] {
    const base = ['/organizer/events', this.eventId()];

    return segment ? [...base, segment] : base;
  }
}
