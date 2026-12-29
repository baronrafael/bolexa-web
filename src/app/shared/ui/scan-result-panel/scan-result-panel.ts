import { StateIcon } from '../state-icon';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatDateEsVe } from '../../formatting/formatters';
import { appLabels } from '../../../core/content/app-labels';
import { scannerLabels } from '../../../core/content/scanner-labels';
import { ScanResult, ScanResultStatus } from '../../../data-access/models';

@Component({
  selector: 'app-scan-result-panel',
  imports: [StateIcon],
  templateUrl: './scan-result-panel.html',
  styleUrl: './scan-result-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScanResultPanel {
  readonly result = input<ScanResult | null>(null);

  protected readonly formatDate = formatDateEsVe;
  protected readonly labels = scannerLabels.scanResultPanel;
  private readonly statusLabels = appLabels.shared.statusBadge.scan;
  protected readonly statusClasses: Record<ScanResultStatus | 'idle', string> = {
    idle: 'border-line bg-base-300/70 text-subtle',
    accepted: 'border-success/40 bg-success/10 text-success',
    already_used: 'border-warning/40 bg-warning/10 text-warning',
    invalid_ticket: 'border-error/40 bg-error/10 text-error',
    wrong_event: 'border-error/40 bg-error/10 text-error',
    cancelled: 'border-error/40 bg-error/10 text-error',
    refunded: 'border-line bg-white/[0.04] text-subtle',
  };

  protected readonly pending = computed(
    () => this.result()?.status === 'accepted' && !this.result()?.checkedInAt,
  );
  protected readonly panelClass = computed(() =>
    this.pending()
      ? 'border-primary/50 bg-primary/10 text-link'
      : this.statusClasses[this.result()?.status ?? 'idle'],
  );
  protected readonly icon = computed(() => {
    const result = this.result();
    if (!result) return 'info';
    if (result.status === 'accepted') return result.checkedInAt ? 'check' : 'clock';
    return result.status === 'already_used' ? 'stop' : 'alert';
  });
  protected readonly title = computed(() => {
    const status = this.result()?.status;

    if (status === 'accepted')
      return this.result()?.checkedInAt ? 'Ingreso registrado' : 'Falta confirmar';
    return status ? this.statusLabels[status] : this.labels.idleTitle;
  });
  protected readonly message = computed(() => {
    const result = this.result();

    return result
      ? result.message || this.labels.defaultMessages[result.status]
      : this.labels.idleMessage;
  });
}
