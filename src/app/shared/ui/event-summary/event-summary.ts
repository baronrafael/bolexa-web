import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import type { Event, Venue } from '../../../data-access/models';
import { formatDateEsVe } from '../../formatting/formatters';
import { EventCover } from '../event-cover';

interface SummaryDetail {
  event: Pick<Event, 'title' | 'coverImageUrl' | 'startsAt'>;
  venue: Pick<Venue, 'name' | 'city'>;
}

@Component({
  selector: 'app-event-summary',
  imports: [EventCover],
  templateUrl: './event-summary.html',
  styleUrls: ['./event-summary.scss', './checkout.scss'],
  host: { '[class.checkout]': '!!poster()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventSummary {
  readonly detail = input.required<SummaryDetail | null>();
  readonly poster = input<string>();
  readonly primary = input(false);
  readonly largeArtwork = input(false);
  readonly deferCover = input(false);
  readonly priority = input('');
  readonly showVenue = input(true);
  readonly address = input<string>();

  protected readonly fallback = appLabels.myTickets.eventFallback;
  protected readonly schedule = computed(() => {
    const start = this.detail()?.event.startsAt;
    if (!start || !Number.isFinite(Date.parse(start))) return null;
    return {
      start,
      date: formatDateEsVe(start, { dateStyle: 'medium' }),
      time: formatDateEsVe(start, { timeStyle: 'short' }),
    };
  });
}
