import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { SearchInput } from '../../../shared/ui/search-input/search-input';
import { EventCategory } from '../../../data-access/models';
import { appLabels } from '../../../core/content/app-labels';
@Component({
  selector: 'app-discovery-tools',
  imports: [SearchInput],
  templateUrl: './discovery-tools.html',
  styleUrl: './discovery-tools.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscoveryTools {
  readonly cities = input.required<string[]>();
  readonly options = input.required<EventCategory[]>();
  readonly query = model.required<string>();
  readonly city = model.required<string>();
  readonly selected = model.required<EventCategory | 'all'>();
  readonly browse = output<void>();
  protected readonly labels = appLabels.home;
  protected readonly categories = appLabels.shared.eventCard.categories;
}
