import { Component, ChangeDetectionStrategy, computed, inject, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import { eventDetailLabels } from '../../../core/content/event-detail-labels';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import type { EventDetail } from '../../../data-access/models';
import { TrackLanes } from '../../../shared/ui/track-lanes/track-lanes';
import { TicketDate } from '../../../shared/ui/ticket-date';
import { FavoriteButton } from '../../../shared/ui/favorite-button/favorite-button';
import { coverSizes, EventCover } from '../../../shared/ui/event-cover';
import { formatDateEsVe } from '../../../shared/formatting/formatters';

@Component({
  selector: 'header[appEventPoster]',
  host: { '[class.track]': 'track()' },
  imports: [TrackLanes, RouterLink, EventCover, TicketDate, FavoriteButton],
  templateUrl: './event-poster.html',
  styleUrl: './event-poster.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventPoster {
  readonly eventDetail = input.required<EventDetail>({ alias: 'appEventPoster' });
  readonly track = input(false);
  readonly filters = input<Params>({});
  protected readonly fromFavorites = computed(() => this.filters()['from'] === 'favorites');
  protected readonly labels = eventDetailLabels;
  protected readonly favorites = inject(FavoritesRepository);
  protected readonly posterSizes = coverSizes.poster;
  protected readonly eventDate = computed(() =>
    formatDateEsVe(this.eventDetail().event.startsAt, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  );
  protected readonly eventTime = computed(() =>
    formatDateEsVe(this.eventDetail().event.startsAt, { hour: 'numeric', minute: '2-digit' }),
  );
  protected readonly categoryLabel = computed(
    () => appLabels.shared.eventCard.categories[this.eventDetail().event.category],
  );
}
