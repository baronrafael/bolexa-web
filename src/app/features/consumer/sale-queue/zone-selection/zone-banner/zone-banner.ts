import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { EventDetail } from '../../../../../data-access/models';
import { FavoritesRepository } from '../../../../../data-access/repositories/favorites-repository';
import { formatDateEsVe } from '../../../../../shared/formatting/formatters';
import { coverSizes, EventCover } from '../../../../../shared/ui/event-cover';
import { TicketDate } from '../../../../../shared/ui/ticket-date';
import { FavoriteButton } from '../../../../../shared/ui/favorite-button/favorite-button';

@Component({
  selector: 'app-zone-banner',
  imports: [EventCover, TicketDate, FavoriteButton],
  templateUrl: './zone-banner.html',
  styleUrls: ['./zone-banner.scss', './theatre.scss'],
  host: { '[class.theatre]': 'theatre()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneBanner {
  readonly detail = input.required<EventDetail>();
  readonly theatre = input(false);
  readonly info = output<void>();
  protected readonly favorites = inject(FavoritesRepository);
  protected readonly sizes = computed(() =>
    this.theatre() ? coverSizes.poster : coverSizes.queue,
  );
  protected readonly title = computed(() => this.detail().event.title.split(' '));
  protected readonly date = computed(() => {
    const date = this.detail().event.startsAt;
    return {
      short: formatDateEsVe(date, { weekday: 'short', day: 'numeric', month: 'short' }),
      year: formatDateEsVe(date, { year: 'numeric' }),
      time: formatDateEsVe(date, { hour: 'numeric', minute: '2-digit' }),
    };
  });
}
