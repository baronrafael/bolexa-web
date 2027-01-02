import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLabels } from '../../../../core/content/app-labels';
import type { EventDetail, Order } from '../../../../data-access/models';
import { formatDateEsVe } from '../../../../shared/formatting/formatters';
import { EventSummary } from '../../../../shared/ui/event-summary/event-summary';
import {
  OrderSummary,
  type OrderSummaryItem,
} from '../../../../shared/ui/order-summary/order-summary';
import { SalePass } from '../../../../shared/ui/sale-pass/sale-pass';
import { TrackLanes } from '../../../../shared/ui/track-lanes/track-lanes';
import { AccountLink } from '../../account-link';
import { BackLink } from '../../back-link';
import { PaymentStamp, type PaymentState } from '../../payment-stamp/payment-stamp';

export const paymentTitles = {
  manual_review: 'Pago en revisión',
  pending: 'Pago pendiente',
  failed: 'Pago rechazado',
  interrupted: 'Compra interrumpida',
  expired: 'La reserva venció',
} satisfies Record<PaymentState, string>;

@Component({
  selector: 'app-payment-result',
  imports: [
    AccountLink,
    RouterLink,
    BackLink,
    PaymentStamp,
    EventSummary,
    TrackLanes,
    SalePass,
    OrderSummary,
  ],
  templateUrl: './payment-result.html',
  styleUrl: './payment-result.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentResult {
  readonly order = input.required<Order>();
  readonly detail = input.required<EventDetail | null>();
  readonly items = input.required<OrderSummaryItem[]>();
  readonly method = input.required<string>();
  readonly persisted = input.required<boolean>();
  readonly state = input.required<PaymentState>();
  readonly closing = input(false);
  readonly refreshing = input(false);
  readonly notice = input('');
  readonly error = input('');
  readonly refresh = output<void>();
  readonly cancel = output<void>();
  protected readonly titles = paymentTitles;
  protected readonly explore = appLabels.navigation.actions.viewMarketplace;
  protected readonly temporary = appLabels.checkout.temporary;
  protected readonly date = formatDateEsVe;
}
