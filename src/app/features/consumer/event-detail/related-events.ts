import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
} from '@angular/core';
import type { EventDetail } from '../../../data-access/models';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { FavoritesRepository } from '../../../data-access/repositories/favorites-repository';
import { EventCard } from '../../../shared/ui/event-card/event-card';
import { similarEvents } from '../home/collections';

@Component({
  selector: 'app-related-events',
  imports: [EventCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (related().length) {
      <section class="mt-12" aria-labelledby="related-events">
        <h2 id="related-events" class="section-title mb-5">También te puede interesar</h2>
        <div class="event-grid">
          @for (other of related(); track other.event.id) {
            <app-event-card
              [favorite]="favorites.stateFor(other.event.id)"
              (favoriteToggle)="favorites.toggle(other.event.id)"
              [eventDetail]="other"
              [filters]="{}"
            />
          }
        </div>
      </section>
    }
  `,
})
export class RelatedEvents {
  readonly current = input.required<EventDetail>();
  protected readonly favorites = inject(FavoritesRepository);
  private readonly repository = inject(EventsRepository);
  private readonly catalog = resource({ loader: () => this.repository.listEvents() });
  protected readonly related = computed(() =>
    this.catalog.hasValue() ? similarEvents(this.current(), this.catalog.value()) : [],
  );
}
