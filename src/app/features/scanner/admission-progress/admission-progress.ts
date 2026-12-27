import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ScannerEventSummary } from '../../../data-access/models';

@Component({
  selector: 'app-admission-progress',
  templateUrl: './admission-progress.html',
  styleUrl: './admission-progress.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdmissionProgress {
  readonly summary = input.required<ScannerEventSummary>();
  protected readonly pending = computed(() =>
    Math.max(0, this.summary().totalTickets - this.summary().checkedInTickets),
  );
  protected readonly percent = computed(() => {
    const { totalTickets, checkedInTickets } = this.summary();
    return totalTickets ? Math.round((checkedInTickets / totalTickets) * 100) : 0;
  });
}
