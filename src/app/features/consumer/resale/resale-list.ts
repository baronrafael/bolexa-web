import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ResaleDetails } from '../../../data-access/repositories/resale';
import { formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { EmptyState } from '../../../shared/ui/page-states';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { AccountTabs } from '../account-tabs';
import { AccountLink } from '../account-link';

type Entry = ResaleDetails & { id: string; listed?: boolean; closed?: boolean };

@Component({
  selector: 'app-resale-list',
  imports: [AccountTabs, AccountLink, EventSummary, StatusBadge, RouterLink, EmptyState],
  templateUrl: './resale-list.html',
  styleUrl: './resale-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResaleList {
  readonly offers = input.required<Entry[]>();
  readonly inventory = input.required<Entry[]>();
  readonly selling = input.required<boolean>();
  readonly eventId = input.required<string | null>();
  readonly event = input<Pick<ResaleDetails, 'event' | 'venue'>>();

  protected readonly money = formatMoneyEsVe;
  protected readonly tabs = computed(() => [
    { id: 'comprar', name: 'Comprar', count: this.offers().length },
    { id: 'vender', name: 'Vender', count: this.inventory().length },
  ]);
  protected readonly groups = computed(() => {
    const entries = this.selling() ? this.inventory() : this.offers();
    const groups = new Map<string, Entry[]>();
    for (const row of entries) {
      const id = row.event.id;
      const group = groups.get(id);
      if (group) group.push(row);
      else groups.set(id, [row]);
    }
    return Array.from(groups, ([id, rows]) => ({ id, detail: rows[0], rows }));
  });
  protected readonly published = computed(() =>
    this.inventory().some((row) => row.listed && !row.closed),
  );
}
