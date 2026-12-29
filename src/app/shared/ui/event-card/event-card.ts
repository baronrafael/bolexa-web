import { TicketDate } from '../ticket-date';
import { coverSizes, EventCover } from '../event-cover';
import { PrepareEvent } from '../../../core/navigation/purchase-pages';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FavoriteButton } from '../favorite-button/favorite-button';
import { Params, RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { eventOffer } from '../../search/event-discovery';
import { EventDetail } from '../../../data-access/models';
import { formatDateEsVe } from '../../formatting/formatters';

@Component({
  selector: 'app-event-card',
  imports: [TicketDate, EventCover, RouterLink, FavoriteButton, PrepareEvent],
  templateUrl: './event-card.html',
  styleUrl: './event-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventCard {
  readonly headingLevel = input<2 | 3>(3);
  readonly compact = input(false);
  readonly opened = output<void>();
  readonly favorite = input<boolean | null>(null);
  readonly favoriteToggle = output<void>();
  readonly filters = input<Params>();
  readonly eventDetail = input.required<EventDetail>();

  protected readonly sizes = coverSizes;
  protected readonly labels = appLabels.shared.eventCard;
  protected readonly offer = computed(() => eventOffer(this.eventDetail().ticketTypes));
  protected readonly time = computed(() =>
    formatDateEsVe(this.eventDetail().event.startsAt, {
      ...(this.compact()
        ? ({ day: 'numeric', month: 'short' } as const)
        : ({ weekday: 'short' } as const)),
      hour: 'numeric',
      minute: '2-digit',
    }),
  );
  protected readonly categoryLabel = computed(
    () => this.labels.categories[this.eventDetail().event.category],
  );
}
