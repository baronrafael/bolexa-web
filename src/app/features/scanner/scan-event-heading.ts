import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ScannerEventSummary } from '../../data-access/models';
import { formatDateEsVe } from '../../shared/formatting/formatters';
import { TicketDate } from '../../shared/ui/ticket-date';

@Component({
  selector: 'app-scan-event-heading',
  imports: [TicketDate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ticket-date [start]="summary().event.startsAt" />
    <div>
      <h1>{{ summary().event.title }}</h1>
      <p>
        {{ summary().venue.name }} ·
        <time [attr.datetime]="summary().event.startsAt">{{ time() }}</time>
      </p>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 1rem;
      min-width: 0;
    }
    app-ticket-date {
      margin-inline: 0.25rem;
    }
    h1 {
      font-size: 1.5rem;
      line-height: 1.15;
      font-weight: 730;
    }
    p {
      color: var(--color-muted);
      font-size: 0.925rem;
      margin-top: 0.2rem;
    }
    time {
      display: inline-block;
    }
    @container viewport (width >=40rem) {
      h1 {
        font-size: 2rem;
      }
    }
    @container viewport (width < 23rem) {
      :host {
        gap: 0.65rem;
      }
      h1 {
        font-size: 1.2rem;
      }
    }
    @container viewport (width < 20rem) {
      :host {
        flex-wrap: wrap;
      }
    }
  `,
})
export class ScanEventHeading {
  readonly summary = input.required<ScannerEventSummary>();
  protected readonly time = computed(() =>
    formatDateEsVe(this.summary().event.startsAt, { hour: 'numeric', minute: '2-digit' }),
  );
}
