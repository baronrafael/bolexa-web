import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatDateEsVe } from '../../../shared/formatting/formatters';

@Component({
  selector: 'app-activity-timeline',
  templateUrl: './activity-timeline.html',
  styleUrl: './activity-timeline.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityTimeline {
  readonly items = input.required<readonly { at: string; label: string; detail?: string }[]>();
  protected readonly date = formatDateEsVe;
}
