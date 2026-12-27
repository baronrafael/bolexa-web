import { EventSummary } from '../../../../shared/ui/event-summary/event-summary';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import { EventDetail } from '../../../../data-access/models';
import { StatusBadge } from '../../../../shared/ui/status-badge/status-badge';

import { eventSales } from '../../event-sales';

@Component({
  selector: 'app-organizer-event-list-item',
  imports: [EventSummary, RouterLink, StatusBadge],
  styleUrl: './organizer-event-list-item.scss',
  templateUrl: './organizer-event-list-item.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerEventListItem {
  readonly detail = input.required<EventDetail>();
  protected readonly actions = organizerLabels.organizerEventSubnav.items.filter(
    (action) => action.segment && action.segment !== 'edit',
  );
  protected readonly sales = computed(() => eventSales(this.detail()));
}
