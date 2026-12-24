import { availableQuantity } from '../../../data-access/event-availability';
import { EventCover } from '../event-cover';
import { PrepareEvent } from '../../../core/navigation/prepare-event';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FavoriteButton } from '../favorite-button/favorite-button';
import { Params, RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { lowestAvailable } from '../../search/event-discovery';
import { EventDetail } from '../../../data-access/models';
import { formatDateEsVe, formatMoneyEsVe } from '../../formatting/formatters';

@Component({
  selector: 'app-event-card',
  imports: [EventCover, RouterLink, FavoriteButton, PrepareEvent],
  templateUrl: './event-card.html',
  styleUrl: './event-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventCard {
  readonly opened = output<void>();
  readonly favorite = input<boolean | null>(null);
  readonly favoriteToggle = output<void>();
  readonly filters = input<Params>();
  readonly eventDetail = input.required<EventDetail>();

  protected readonly labels = appLabels.shared.eventCard;
  protected readonly lowestTicketType = computed(() =>
    lowestAvailable(this.eventDetail().ticketTypes),
  );
  protected readonly availableTickets = computed(() => {
    return this.eventDetail().ticketTypes.reduce((sum, type) => sum + availableQuantity(type), 0);
  });
  protected readonly date = computed(() => {
    const start = this.eventDetail().event.startsAt;
    return {
      day: formatDateEsVe(start, { day: '2-digit' }),
      month: formatDateEsVe(start, { month: 'short' }).replace('.', ''),
      time: formatDateEsVe(start, { weekday: 'short', hour: 'numeric', minute: '2-digit' }),
      full: formatDateEsVe(start),
    };
  });
  protected readonly paused = computed(() =>
    this.eventDetail().ticketTypes.some(
      (t) => t.status === 'paused' && t.quantitySold < t.quantityTotal,
    ),
  );
  protected readonly categoryLabel = computed(
    () => this.labels.categories[this.eventDetail().event.category],
  );

  protected readonly formatMoney = formatMoneyEsVe;
}
