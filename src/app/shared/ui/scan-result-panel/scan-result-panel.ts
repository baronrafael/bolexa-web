import { StateIcon } from '../state-icon';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatDateEsVe } from '../../formatting/formatters';
import { appLabels } from '../../../core/content/app-labels';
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
  protected readonly labels = appLabels.shared.scanResultPanel;
  private readonly statusLabels = appLabels.shared.statusBadge.scan;
  private readonly statusClasses: Record<ScanResultStatus | 'idle', string> = {
    idle: 'border-white/10 bg-base-300/70 text-slate-300',
    accepted: 'border-success/40 bg-success/10 text-success',
    already_used: 'border-warning/40 bg-warning/10 text-warning',
    invalid_ticket: 'border-error/40 bg-error/10 text-error',
    wrong_event: 'border-error/40 bg-error/10 text-error',
    cancelled: 'border-error/40 bg-error/10 text-error',
    refunded: 'border-white/10 bg-white/[0.04] text-slate-300',
  };

  protected readonly panelClass = computed(() => {
    const status = this.result()?.status ?? 'idle';

    if (status === 'accepted' && !this.result()?.checkedInAt)
      return 'rounded-2xl border border-primary/50 bg-primary/10 p-5 text-link';
    return `rounded-2xl border p-5 ${this.statusClasses[status]}`;
  });
  protected readonly icon = computed(() => {
    const result = this.result();
    if (!result) return 'info';
    if (result.status === 'accepted') return result.checkedInAt ? 'check' : 'clock';
    return result.status === 'already_used' ? 'stop' : 'alert';
  });
  protected readonly title = computed(() => {
    const status = this.result()?.status;

    if (status === 'accepted')
      return this.result()?.checkedInAt ? 'Ingreso registrado' : 'Entrada válida · Falta confirmar';
    return status ? this.statusLabels[status] : this.labels.idleTitle;
  });
  protected readonly message = computed(() => {
    const result = this.result();

    return result
      ? result.message || this.labels.defaultMessages[result.status]
      : this.labels.idleMessage;
  });
}
