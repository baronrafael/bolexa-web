import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLabels } from '../../../core/content/app-labels';
import type { PurchaseItem } from '../../../data-access/repositories/tickets-repository';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { EventCover } from '../../../shared/ui/event-cover';
import { EmptyWallet } from './empty-wallet';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

@Component({
  selector: 'app-purchase-list',
  imports: [EmptyWallet, EventCover, RouterLink, StatusBadge],
  templateUrl: './purchase-list.html',
  styleUrl: './purchase-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseList {
  readonly purchases = input.required<PurchaseItem[]>();
  protected readonly labels = appLabels;
  protected readonly money = formatMoneyEsVe;
  protected date(value: string) {
    return Number.isFinite(Date.parse(value)) ? formatDateEsVe(value) : 'Fecha por confirmar';
  }
}
