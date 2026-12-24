import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface ChartBar {
  label: string;
  value: number | string;
  percentage: number;
}

const colors = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  warning: 'bg-warning',
} as const;

@Component({
  selector: 'app-bar-chart',
  host: { class: 'panel panel-body' },
  templateUrl: './bar-chart.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChart {
  readonly heading = input.required<string>();
  readonly bars = input.required<readonly ChartBar[]>();
  readonly tone = input<keyof typeof colors>('primary');
  protected readonly colors = colors;
}
