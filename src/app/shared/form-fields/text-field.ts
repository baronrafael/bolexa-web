import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-text-field',
  imports: [],
  template: `
    <label class="form-control">
      <span class="label-text">{{ label() }} <ng-content select="[labelHint]" /></span>
      <ng-content select="[fieldIcon]" />
      <input
        class="input"
        [attr.name]="name()"
        [attr.autocomplete]="autocomplete()"
        [required]="required()"
        [type]="type()"
        [attr.aria-describedby]="invalid() ? describedBy() : null"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        [placeholder]="placeholder()"
        [value]="value()"
        (input)="updateValue($event)"
      />
      <ng-content />
    </label>
  `,
  styles: [
    `
      :host(.with-icon) .input {
        grid-area: 2/1;
        padding-inline-start: var(--input-icon-offset, 3rem);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextField {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly name = input<string | null>(null);
  readonly autocomplete = input<string | null>(null);
  readonly type = input('text');
  readonly placeholder = input('');
  readonly required = input(false);
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);

  readonly valueChange = output<string>();

  protected updateValue(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value);
  }
}
