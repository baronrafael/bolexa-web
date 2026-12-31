import { revealOption } from '../../../shared/ui/focus-after-render';
import { EventCover } from '../../../shared/ui/event-cover';
import { PrepareEvent } from '../../../core/navigation/purchase-pages';
import { DiscoveryPreferences } from '../discovery-preferences';
import { appLabels } from '../../../core/content/app-labels';
import { EventCategory } from '../../../data-access/models';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventDetail } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { formatDateEsVe, formatTicketPrice } from '../../../shared/formatting/formatters';
import { buildCollections } from './collections';

@Component({
  selector: 'app-event-collections',
  imports: [EventCover, RouterLink, PrepareEvent],
  templateUrl: './event-collections.html',
  styleUrl: './event-collections.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventCollections {
  readonly events = input.required<EventDetail[]>();
  readonly cities = input.required<string[]>();
  protected readonly revealOption = revealOption;
  protected readonly preferences = inject(DiscoveryPreferences);
  protected readonly labels = appLabels.shared.eventCard.categories;
  protected readonly categories = Object.keys(this.labels) as EventCategory[];
  protected async toggle(category: EventCategory) {
    await this.preferences.toggle(category);
    this.showPersonal();
  }
  protected async setCity(city: string) {
    await this.preferences.preferCity(city);
    this.showPersonal();
  }
  private showPersonal() {
    if (this.groups().some((g) => g.id === 'personal')) this.selected.set('personal');
  }
  private readonly sales = inject(EventsRepository).paidQuantities;
  private readonly favorites = inject(FavoritesRepository);
  protected readonly groups = computed(() =>
    buildCollections(
      this.events(),
      this.favorites.ids(),
      this.sales(),
      this.preferences.interests(),
      this.preferences.city(),
    ),
  );
  protected readonly selected = linkedSignal<
    ReturnType<typeof buildCollections>,
    string | undefined
  >({
    source: this.groups,
    computation: (groups, previous) =>
      groups.some((group) => group.id === previous?.value) ? previous?.value : groups[0]?.id,
  });
  protected readonly picks = computed(() => {
    const group = this.groups().find((item) => item.id === this.selected());
    return (
      group?.items.map((item) => {
        const { event, venue } = item.detail;
        return {
          event,
          city: venue.city,
          cover: event.coverImageUrl,
          date: formatDateEsVe(event.startsAt, { day: 'numeric', month: 'short' }),
          caption: 'reason' in item ? item.reason : 'Desde ' + formatTicketPrice(item.type),
        };
      }) ?? []
    );
  });
}
