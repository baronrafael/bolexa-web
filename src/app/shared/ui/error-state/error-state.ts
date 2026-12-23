import { StateIcon } from '../state-icon';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  imports: [StateIcon],
  templateUrl: './error-state.html',
  styleUrl: './error-state.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorState {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly retryLabel = input.required<string>();
  readonly retry = output<void>();
}
