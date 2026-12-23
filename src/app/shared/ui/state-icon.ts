import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const paths = {
  check: 'M5 12.5 10 17 19 7',
  clock: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  alert: 'M12 8v5m0 3v.1 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  info: 'M12 11v5m0-8v.1 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  stop: 'M6 6l12 12 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  dot: 'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  pause: 'M9 8v8m6-8v8 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
};
export type StateIconName = keyof typeof paths;
@Component({
  selector: 'app-state-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex;flex:none' },
  template: `<svg
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    [attr.fill]="name() === 'dot' ? 'currentColor' : 'none'"
    stroke="currentColor"
    stroke-width="2.3"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path [attr.d]="paths[name()]" />
  </svg>`,
})
export class StateIcon {
  readonly name = input.required<StateIconName>();
  protected readonly paths = paths;
}
