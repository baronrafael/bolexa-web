import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FavoriteButton } from '../favorite-button/favorite-button';
import { Params, RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { coverSources, eventCover, lowestAvailable } from '../../search/event-discovery';
import { EventDetail } from '../../../data-access/models';
import { formatDateEsVe, formatMoneyEsVe } from '../../formatting/formatters';

@Component({
  selector: 'app-event-card',
  imports: [RouterLink, FavoriteButton],
  templateUrl: './event-card.html',
  styleUrl: './event-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventCard {
  readonly opened = output<void>();
  readonly removed = output<void>();
  readonly filters = input<Params>();
  readonly eventDetail = input.required<EventDetail>();

  protected readonly labels = appLabels.shared.eventCard;
  protected readonly lowestTicketType = computed(() =>
    lowestAvailable(this.eventDetail().ticketTypes),
  );
  protected readonly availableTickets = computed(() => {
    return this.eventDetail().ticketTypes.reduce(
      (sum, type) =>
        type.status === 'active' ? sum + Math.max(type.quantityTotal - type.quantitySold, 0) : sum,
      0,
    );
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

  protected hideCover(event: Event) {
    (event.target as HTMLImageElement).hidden = true;
  }
  protected formatMoney(value: number, currency: string): string {
    return formatMoneyEsVe(value, currency);
  }

  protected readonly sources = computed(() =>
    coverSources(this.eventDetail().event.coverImageUrl, [360, 540, 800, 1080]),
  );
  protected readonly cover = computed(() =>
    eventCover(this.eventDetail().event.coverImageUrl, 800),
  );
}
