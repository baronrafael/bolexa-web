import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { SearchInput } from '../../../../shared/ui/search-input/search-input';
@Component({
  selector: 'app-organizer-list-tools',
  imports: [SearchInput],
  templateUrl: './organizer-list-tools.html',
  styleUrl: './organizer-list-tools.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerListTools {
  readonly label = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly query = input.required<string>();
  readonly summary = input.required<string>();
  readonly filters = input.required<string[]>();
  readonly queryChange = output<string>();
  readonly cleared = output<void>();
  protected readonly expanded = signal(false);
}
