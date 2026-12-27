import { EventSummary } from '../event-summary/event-summary';
import { TicketPager, TicketPosition } from './ticket-pager';
import qrcode from 'qrcode-generator';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import { ticketLabels, TicketState } from './ticket-state';
import { formatDateEsVe } from '../../formatting/formatters';
import { EventDetail, Ticket } from '../../../data-access/models';
import { StatusBadge } from '../status-badge/status-badge';

export function createTicketQr(value: string) {
  const code = qrcode(0, 'M');
  code.addData(value);
  code.make();
  return code;
}
@Component({
  selector: 'app-qr-ticket-card',
  imports: [EventSummary, StatusBadge, TicketPager],
  templateUrl: './qr-ticket-card.html',
  styleUrl: './qr-ticket-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrTicketCard {
  readonly ticket = input.required<Ticket>();
  readonly detail = input.required<EventDetail | null>();
  readonly position = input<TicketPosition | null>(null);
  readonly typeName = input.required<string | null>();
  readonly state = input.required<TicketState>();
  protected readonly statuses = ticketLabels;
  protected readonly date = formatDateEsVe;
  private readonly token = computed(() => (this.state() === 'valid' ? this.ticket().qrCode : ''));
  protected readonly manual = linkedSignal({ source: this.token, computation: () => false });
  protected readonly image = computed(() => createTicketQr(this.token()).createDataURL(10, 40));
  protected readonly brand = appLabels.brand.name;
}
