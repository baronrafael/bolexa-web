import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-favorite-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorite-button.html',
  styleUrl: './favorite-button.scss',
})
export class FavoriteButton {
  readonly withLabel = input(false);
  readonly title = input.required<string>();
  readonly saved = input.required<boolean | null>();
  readonly toggleRequested = output<void>();
}
