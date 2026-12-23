import { StateIcon } from '../state-icon';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ActionFeedbackTone = 'success' | 'error' | 'info';

@Component({
  selector: 'app-action-feedback',
  imports: [StateIcon],
  templateUrl: './action-feedback.html',
  styleUrl: './action-feedback.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionFeedback {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly tone = input<ActionFeedbackTone>('info');

  private readonly toneClasses: Record<ActionFeedbackTone, string> = {
    error: 'border-error/30 bg-error/10 text-error',
    info: 'border-info/30 bg-info/10 text-info',
    success: 'border-success/30 bg-success/10 text-success',
  };

  protected readonly containerClass = computed(() => this.toneClasses[this.tone()]);
}
