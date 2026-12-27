import { injectEventOperations } from '../event-operations';
import { RouterLink } from '@angular/router';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { eventSales } from '../event-sales';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

@Component({
  selector: 'app-organizer-event-detail',
  imports: [EventSummary, EmptyState, ErrorState, LoadingState, RouterLink, StatusBadge],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerEventDetail {
  protected readonly data = injectEventOperations('attendees');

  protected readonly labels = organizerLabels;
  protected readonly sales = computed(() => {
    const detail = this.data.detail();
    return detail ? eventSales(detail) : null;
  });
  protected readonly attended = computed(
    () => this.data.attendees().filter(({ ticket }) => ticket.status === 'used').length,
  );
  protected readonly pending = computed(
    () => this.data.attendees().filter(({ ticket }) => ticket.status === 'valid').length,
  );
  protected readonly progress = computed(() => {
    const total = this.attended() + this.pending();
    return total ? Math.round((100 * this.attended()) / total) : 0;
  });
}
