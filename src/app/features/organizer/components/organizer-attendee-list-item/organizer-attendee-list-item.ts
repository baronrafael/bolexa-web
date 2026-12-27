import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import { Attendee } from '../../../../data-access/models';
import { StatusBadge } from '../../../../shared/ui/status-badge/status-badge';

type OrganizerAttendeesLabels = typeof organizerLabels.organizerAttendees;

@Component({
  selector: 'app-organizer-attendee-list-item',
  imports: [RouterLink, StatusBadge],
  styleUrl: './organizer-attendee-list-item.scss',
  templateUrl: './organizer-attendee-list-item.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerAttendeeListItem {
  readonly attendee = input.required<Attendee>();
  readonly labels = input.required<OrganizerAttendeesLabels>();
  readonly checkInLabel = input.required<string>();
}
