import { SalePass } from '../sale-pass/sale-pass';
import { ticketAvailability } from './availability';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  numberAttribute,
  output,
} from '@angular/core';
import { appLabels } from '../../../core/content/app-labels';
import { TicketType } from '../../../data-access/models';
import { formatTicketPrice } from '../../formatting/formatters';

@Component({
  selector: 'app-ticket-type-selector',
  imports: [SalePass],
  templateUrl: './ticket-type-selector.html',
  styleUrls: ['./ticket-type-selector.scss', './single.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketTypeSelector {
  readonly ticketType = input.required<TicketType>();
  readonly quantity = input(0, { transform: sanitizeQuantity });
  readonly readOnly = input(false);
  readonly editor = input(false);
  readonly single = input(false);
  readonly quantityChange = output<number>();

  protected readonly labels = appLabels.shared.ticketTypeSelector;
  private readonly stock = computed(() => ticketAvailability(this.ticketType()));
  protected readonly availableTickets = computed(() => this.stock().limit);
  protected readonly unavailable = computed(() => !this.availableTickets());
  protected readonly availability = computed(() => this.stock().label);
  protected readonly ticketPrice = formatTicketPrice;

  protected decrement(): void {
    this.quantityChange.emit(Math.max(this.quantity() - 1, 0));
  }

  protected increment(): void {
    if (this.unavailable() || this.quantity() >= this.availableTickets()) {
      return;
    }

    this.quantityChange.emit(this.quantity() + 1);
  }
}

function sanitizeQuantity(value: unknown): number {
  const quantity = numberAttribute(value);

  return Number.isSafeInteger(quantity) ? Math.max(quantity, 0) : 0;
}
