import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { SearchInput, SearchSuggestion } from '../../../shared/ui/search-input/search-input';
@Component({
  selector: 'app-discovery-tools',
  imports: [SearchInput],
  templateUrl: './discovery-tools.html',
  styleUrl: './discovery-tools.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscoveryTools {
  readonly cities = input.required<string[]>();
  readonly query = model.required<string>();
  readonly city = model.required<string>();
  readonly browse = output<void>();
  readonly suggestions = input.required<SearchSuggestion[]>();
  readonly picked = output<string>();
}
