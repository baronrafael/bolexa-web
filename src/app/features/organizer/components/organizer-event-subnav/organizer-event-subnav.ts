import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { organizerLabels } from '../../../../core/content/organizer-labels';

@Component({
  selector: 'app-organizer-event-subnav',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './organizer-event-subnav.html',
  styleUrl: './organizer-event-subnav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerEventSubnav {
  readonly eventId = input.required<string>();

  protected readonly labels = organizerLabels.organizerEventSubnav;

  protected linkFor(segment: string): unknown[] {
    const base = ['/organizer/events', this.eventId()];

    return segment ? [...base, segment] : base;
  }
}
