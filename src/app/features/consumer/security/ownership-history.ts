import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BackLink } from '../back-link';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Security } from '../../../data-access/repositories/security';
import { formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { ActivityTimeline } from './activity-timeline';

@Component({
  selector: 'app-ownership-history',
  imports: [BackLink, RouterLink, ActivityTimeline],
  templateUrl: './ownership-history.html',
  styleUrl: './ownership-history.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnershipHistory {
  private readonly service = inject(Security);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  protected readonly ticketId = computed(() => this.params().get('ticket'));
  protected readonly rows = computed(() =>
    this.service
      .history()
      .filter((t) => !this.ticketId() || t.id === this.ticketId())
      .map((t) => ({
        ...t,
        movements: t.movements.map((m) => ({
          at: m.at,
          label: m.label,
          detail: m.sale
            ? 'Importe simulado · ' + formatMoneyEsVe(m.sale.amount, m.sale.currency)
            : undefined,
        })),
      })),
  );
}
