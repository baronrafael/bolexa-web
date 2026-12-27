import { RouterLink } from '@angular/router';
import { StateIcon } from '../state-icon';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  imports: [RouterLink, StateIcon],
  templateUrl: './error-state.html',
  styleUrl: './error-state.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorState {
  readonly page = input(false);
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly actionLink = input.required<string>();
  readonly actionLabel = input.required<string>();
  readonly retry = output<void>();
}
