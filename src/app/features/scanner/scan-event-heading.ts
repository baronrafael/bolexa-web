import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ScannerEventSummary } from '../../data-access/models';
import { formatDateEsVe } from '../../shared/formatting/formatters';
import { TicketDate } from '../../shared/ui/ticket-date';

@Component({
  selector: 'app-scan-event-heading',
  imports: [TicketDate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center gap-4">
      <app-ticket-date [start]="summary().event.startsAt" />
      <div class="min-w-0 grow basis-48">
        <h1 class="page-title">{{ summary().event.title }}</h1>
        <p class="text-muted text-sm mt-1">{{ summary().venue.name }} · {{ time() }}</p>
      </div>
    </div>
  `,
})
export class ScanEventHeading {
  readonly summary = input.required<ScannerEventSummary>();
  protected readonly time = computed(() =>
    formatDateEsVe(this.summary().event.startsAt, { hour: 'numeric', minute: '2-digit' }),
  );
}
