import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatDateEsVe } from '../formatting/formatters';

@Component({
  selector: 'app-ticket-date',
  template: `<time class="numeric" [attr.datetime]="start()" [attr.aria-label]="date().full"
    ><b>{{ date().day }}</b
    ><span>{{ date().month }}</span></time
  >`,
  styleUrl: './ticket-date.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketDate {
  readonly start = input.required<string>();
  protected readonly date = computed(() => ({
    day: formatDateEsVe(this.start(), { day: '2-digit' }),
    month: formatDateEsVe(this.start(), { month: 'short' }).replace('.', ''),
    full: formatDateEsVe(this.start(), { dateStyle: 'full' }),
  }));
}
