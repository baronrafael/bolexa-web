import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catalogFilters } from '../../../core/navigation/catalog-filters';
import { seatedSlug } from '../../../core/navigation/purchase-pages';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { EventDetail } from '../event-detail/event-detail';
import { ZoneSelection } from '../sale-queue/zone-selection/zone-selection';
import { SeatChoices } from './seat-choices/seat-choices';
import { SeatPlan } from './seat-plan/seat-plan';

@Component({
  imports: [ZoneSelection, SeatChoices, SeatPlan, EventDetail],
  selector: 'app-seat-selection',
  host: {
    '(window:online)': 'online.set(true)',
    '(window:offline)': 'online.set(false)',
  },
  styleUrl: './seat-selection.scss',
  templateUrl: './seat-selection.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatSelection {
  protected readonly online = signal(navigator.onLine);
  private readonly repository = inject(EventsRepository);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly filters = computed(() => catalogFilters(this.query()));
  // An organizer can change the inventory. Only the small, mixed room fits on one plan.
  protected readonly show = computed(() => {
    const detail = this.repository.snapshotBySlug(seatedSlug);
    if (!detail || detail.event.requiresQueue || detail.ticketTypes.length !== 2) return null;
    const numbered = detail.ticketTypes.find((t) => t.seatsPerRow);
    const general = detail.ticketTypes.find((t) => !t.seatsPerRow);
    return numbered?.seatsPerRow === 6 &&
      numbered.quantityTotal <= 36 &&
      general &&
      numbered.currency === general.currency &&
      numbered.status === 'active' &&
      general.status === 'active'
      ? detail
      : null;
  });
}
