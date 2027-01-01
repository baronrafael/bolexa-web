import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import type { EventDetail } from '../../../../data-access/models';
import { FavoritesRepository } from '../../../../data-access/repositories/favorites-repository';
import { appLabels } from '../../../../core/content/app-labels';
import { formatDateEsVe } from '../../../../shared/formatting/formatters';
import { coverSizes, EventCover } from '../../../../shared/ui/event-cover';
import { TicketDate } from '../../../../shared/ui/ticket-date';
import { FavoriteButton } from '../../../../shared/ui/favorite-button/favorite-button';

@Component({
  selector: 'app-sale-poster',
  imports: [RouterLink, EventCover, TicketDate, FavoriteButton],
  templateUrl: './sale-poster.html',
  styleUrl: './sale-poster.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalePoster {
  readonly detail = input.required<EventDetail>();
  readonly filters = input.required<Params>();
  readonly share = output<void>();
  protected readonly favorites = inject(FavoritesRepository);
  protected readonly sizes = coverSizes.queue;
  protected readonly categories = appLabels.shared.eventCard.categories;
  protected readonly fromFavorites = computed(() => this.filters()['from'] === 'favorites');
  protected readonly date = computed(() => {
    const { startsAt } = this.detail().event;
    return {
      short: formatDateEsVe(startsAt, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      full: formatDateEsVe(startsAt, { dateStyle: 'full' }),
      time: formatDateEsVe(startsAt, { hour: 'numeric', minute: '2-digit' }),
    };
  });
  readonly calendar = input.required<string | null>();
  readonly directions = input.required<string | null>();
}
