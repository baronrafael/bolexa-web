import { EventCover } from '../../../../shared/ui/event-cover';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import { EventDetail } from '../../../../data-access/models';
import { StatusBadge } from '../../../../shared/ui/status-badge/status-badge';

import { eventSales } from '../../event-sales';
import { eventCover } from '../../../../shared/search/event-discovery';
import { formatDateEsVe } from '../../../../shared/formatting/formatters';

@Component({
  selector: 'app-organizer-event-list-item',
  imports: [EventCover, RouterLink, StatusBadge],
  templateUrl: './organizer-event-list-item.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerEventListItem {
  readonly detail = input.required<EventDetail>();
  protected readonly actions = organizerLabels.organizerEventSubnav.items;
  protected readonly sales = computed(() => eventSales(this.detail()));
  protected readonly cover = computed(() => eventCover(this.detail().event.coverImageUrl, 320));
  protected readonly date = computed(() => formatDateEsVe(this.detail().event.startsAt));
}
