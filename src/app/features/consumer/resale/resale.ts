import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ResaleRepository } from '../../../data-access/repositories/resale';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { EventSummary } from '../../../shared/ui/event-summary/event-summary';
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { ticketClock, ticketLabels } from '../../../shared/ui/qr-ticket-card/ticket-state';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { AccountLink } from '../account-link';
import { BackLink } from '../back-link';
import { PurchaseSafety } from '../purchase-safety';
import { ResaleList } from './resale-list';

const titles = {
  market: 'Reventa de entradas',
  publish: 'Revender entrada',
  listed: 'Entrada publicada',
  withdrawn: 'Publicación retirada',
  review: 'Revisar compra',
  own: 'Es tu publicación',
  bought: 'Compra confirmada',
  sold: 'Venta completada',
  closed: 'Publicación cerrada',
  unavailable: 'Entrada no disponible',
  missing: 'Recibo no disponible',
};

@Component({
  selector: 'app-resale',
  imports: [
    RouterLink,
    EventSummary,
    AccountLink,
    BackLink,
    StatusBadge,
    PurchaseSafety,
    ResaleList,
  ],
  templateUrl: './resale.html',
  styleUrl: './resale.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Resale {
  private readonly repo = inject(ResaleRepository);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  private readonly now = ticketClock();
  private readonly focus = injectFocusAfterRender();
  protected readonly ticketLabels = ticketLabels;
  protected readonly date = formatDateEsVe;
  protected readonly money = formatMoneyEsVe;
  protected readonly titles = titles;
  protected readonly persisted = this.repo.persisted;
  protected readonly busy = signal(false);
  protected readonly error = linkedSignal({ source: this.params, computation: () => '' });
  private readonly withdrawn = linkedSignal({ source: this.params, computation: () => false });

  protected readonly eventId = computed(() => this.params().get('event') || null);
  protected readonly event = computed(() =>
    this.eventId() ? this.repo.event(this.eventId()!) : undefined,
  );
  protected readonly selling = computed(() => this.params().get('vista') === 'vender');
  protected readonly ticketId = computed(() => this.params().get('ticket'));
  private readonly offerId = computed(() => this.params().get('offer'));
  private readonly receiptId = computed(() => this.params().get('recibo'));
  private readonly offers = computed(() => this.repo.offers(this.eventId(), this.now()));
  protected readonly available = computed(() => this.offers().filter((o) => !o.manageId));
  protected readonly inventory = computed(() => this.repo.inventory(this.eventId(), this.now()));
  protected readonly selected = computed(() =>
    this.offerId() ? this.offers().find((o) => o.id === this.offerId()) : undefined,
  );
  protected readonly owner = computed(() =>
    this.ticketId() ? this.repo.forOwner(this.ticketId()!, this.now()) : undefined,
  );
  protected readonly receipt = computed(() =>
    this.receiptId() ? this.repo.receipt(this.receiptId()!, this.now()) : undefined,
  );

  protected readonly mode = computed<keyof typeof titles>(() => {
    if (this.receiptId() !== null) {
      const receipt = this.receipt();
      return !receipt ? 'missing' : receipt.buyer ? 'bought' : 'sold';
    }
    if (this.ticketId() !== null) {
      const owner = this.owner();
      if (owner?.listingId) return owner.details && !owner.details.closed ? 'listed' : 'closed';
      if (owner && this.withdrawn()) return 'withdrawn';
      return owner?.details ? 'publish' : 'unavailable';
    }
    if (this.offerId() !== null) {
      const offer = this.selected();
      return !offer ? 'unavailable' : offer.manageId ? 'own' : 'review';
    }
    return 'market';
  });
  protected readonly detail = computed(() => {
    if (this.receiptId() !== null) return this.receipt()?.details;
    return this.ticketId() !== null ? this.owner()?.details : this.selected();
  });
  protected readonly quantity = computed(() => {
    const pass = this.owner()?.details;
    if (!pass || pass.seat || this.receiptId() !== null) return '1 entrada';
    const group = this.inventory().filter((row) => row.event.id === pass.event.id);
    const index = group.findIndex((row) => row.id === this.ticketId());
    return group.length > 1 && index >= 0 ? `Entrada ${index + 1} de ${group.length}` : '1 entrada';
  });
  protected readonly relatedTicket = computed(
    () => this.receipt()?.ticketId ?? (this.owner() ? this.ticketId() : this.selected()?.manageId),
  );
  protected readonly backToSeller = computed(
    () => this.ticketId() !== null || this.mode() === 'sold' || this.mode() === 'own',
  );

  constructor() {
    // Angular keeps this route mounted when a link switches between the list and an offer.
    let previous: keyof typeof titles | undefined;
    effect(() => {
      const mode = this.mode();
      if (previous && previous !== mode) this.focus('h1');
      previous = mode;
    });
  }

  protected publish(id: string) {
    void this.run(() => this.repo.publish(id));
  }
  protected withdraw(id: string) {
    void this.run(
      () => this.repo.withdraw(id),
      () => this.withdrawn.set(true),
    );
  }
  protected buy(id: string, result: 'approved' | 'declined') {
    void this.run(
      () => this.repo.simulatePurchase(id, result),
      () => {
        void this.router.navigate(['/resale'], { queryParams: { recibo: id }, replaceUrl: true });
      },
    );
  }
  private async run(change: () => Promise<string>, success?: () => void) {
    if (this.busy()) return;
    const params = this.params();
    this.busy.set(true);
    this.error.set('');
    try {
      await change();
      if (params === this.params()) success?.();
    } catch (e) {
      if (params === this.params()) {
        this.error.set(
          e instanceof Error
            ? e.message
            : 'No pudimos completar la operación. Revisa Mis entradas.',
        );
        this.focus('.failure');
      }
    } finally {
      this.busy.set(false);
    }
  }
}
