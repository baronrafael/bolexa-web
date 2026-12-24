import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { organizerLabels } from '../../../../core/content/organizer-labels';
import type { TicketDraft } from '../../../../data-access/event-rules';
import type { Event, Venue } from '../../../../data-access/models';
import { TierPrices } from '../tier-prices/tier-prices';
import { EventCover } from '../../../../shared/ui/event-cover';

@Component({
  selector: 'app-event-preview',
  imports: [TierPrices, EventCover],
  templateUrl: './event-preview.html',
  styleUrl: './event-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventPreview {
  readonly event = input.required<Pick<Event, 'title' | 'category' | 'description'>>();
  readonly date = input.required<string>();
  readonly venue = input<Venue>();
  readonly types = input.required<TicketDraft[]>();
  readonly cover = input.required<string>();
  readonly coverFailed = output<string>();

  protected readonly categoryLabels = organizerLabels.shared.eventCard.categories;
  protected readonly total = computed(() =>
    this.types().reduce(
      (sum, t) => sum + (Number.isSafeInteger(t.quantityTotal) ? t.quantityTotal : 0),
      0,
    ),
  );
}
