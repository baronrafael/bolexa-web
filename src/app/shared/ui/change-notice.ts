import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-change-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' },
  template: `
    @if (message(); as text) {
      <span>{{ text }}</span>
      @if (canUndo()) {
        <button type="button" class="undo btn btn-ghost text-link" (click)="undo.emit()">
          Deshacer
        </button>
      }
    }
  `,
  styles: `
    :host(:not(:empty)) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.25rem 0.75rem;
      margin-block: 0.75rem;
      min-height: var(--target);
      padding: 0.625rem 0.875rem;
      background: var(--surface-selected);
      border-radius: var(--radius-field);
      font-size: 0.9rem;
    }
    span {
      flex: 1 1 9rem;
    }
  `,
})
export class ChangeNotice {
  readonly message = input<string>();
  readonly canUndo = input(false);
  readonly undo = output<void>();
}
