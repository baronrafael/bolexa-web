import { EventCover } from '../event-cover';
import qrcode from 'qrcode-generator';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import { ticketLabels, TicketState } from './ticket-state';
import { formatDateEsVe } from '../../formatting/formatters';
import { eventCover } from '../../search/event-discovery';
import { Event, Ticket, Venue } from '../../../data-access/models';
import { StatusBadge } from '../status-badge/status-badge';

export function createTicketQr(value: string) {
  const code = qrcode(0, 'M');
  code.addData(value);
  code.make();
  return code;
}
@Component({
  selector: 'app-qr-ticket-card',
  imports: [EventCover, StatusBadge],
  templateUrl: './qr-ticket-card.html',
  styleUrl: './qr-ticket-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrTicketCard {
  readonly ticket = input.required<Ticket>();
  readonly event = input<Event>();
  readonly venue = input<Venue>();
  readonly typeName = input.required<string | null>();
  readonly state = input.required<TicketState>();
  protected readonly statuses = ticketLabels;
  protected readonly date = formatDateEsVe;
  protected readonly cover = computed(() => eventCover(this.event()?.coverImageUrl, 900));
  protected readonly start = computed(() => {
    const value = this.event()?.startsAt;
    return value && Number.isFinite(Date.parse(value))
      ? formatDateEsVe(value)
      : 'Fecha por confirmar';
  });

  protected readonly image = computed(() =>
    createTicketQr(this.ticket().qrCode).createDataURL(10, 40),
  );

  protected readonly brand = appLabels.brand.name;
}
