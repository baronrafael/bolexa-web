import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map, timer } from 'rxjs';
import { ResaleRepository } from '../../../data-access/repositories/resale';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { EventCover } from '../../../shared/ui/event-cover';
import { PurchaseSafety } from '../purchase-safety';

interface Receipt {
  ticketId: string;
  message: string;
}

@Component({
  selector: 'app-resale',
  imports: [RouterLink, EventCover, PurchaseSafety],
  templateUrl: './resale.html',
  styleUrl: './resale.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Resale {
  private readonly repo = inject(ResaleRepository);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  private readonly now = toSignal(timer(0, 30000).pipe(map(() => Date.now())), {
    initialValue: Date.now(),
  });
  protected readonly date = formatDateEsVe;
  protected readonly money = formatMoneyEsVe;
  protected readonly persisted = this.repo.persisted;
  protected readonly ticketId = computed(() => this.params().get('ticket'));
  protected readonly offerId = computed(() => this.params().get('offer'));
  protected readonly eventId = computed(() => this.params().get('event'));
  protected readonly offers = computed(() => this.repo.offers(this.eventId(), this.now()));
  protected readonly selected = computed(() => this.offers().find((o) => o.id === this.offerId()));
  protected readonly owner = computed(() => this.repo.forOwner(this.ticketId() ?? '', this.now()));
  protected readonly busy = signal(false);
  protected readonly error = linkedSignal({ source: this.params, computation: () => '' });
  protected readonly done = linkedSignal({
    source: this.params,
    computation: (): Receipt | null => null,
  });

  protected publish(id: string) {
    void this.run(async () => {
      await this.repo.publish(id);
      return {
        message: 'Entrada publicada. Tu QR anterior ya no sirve para ingresar.',
        ticketId: id,
      };
    });
  }
  protected withdraw(id: string) {
    void this.run(async () => ({
      ticketId: await this.repo.withdraw(id),
      message: 'Publicación retirada. Revisa tu entrada antes de ir al evento.',
    }));
  }
  protected buy(id: string, result: 'approved' | 'declined') {
    void this.run(async () => ({
      ticketId: await this.repo.simulatePurchase(id, result),
      message: 'Compra simulada. La entrada está a tu nombre y tiene un QR nuevo.',
    }));
  }
  private async run(change: () => Promise<Receipt>) {
    if (this.busy()) return;
    const params = this.params();
    this.busy.set(true);
    this.error.set('');
    try {
      const receipt = await change();
      if (params === this.params()) this.done.set(receipt);
    } catch (e) {
      if (params === this.params())
        this.error.set(
          e instanceof Error
            ? e.message
            : 'No pudimos completar la operación. Revisa Mis entradas.',
        );
    } finally {
      this.busy.set(false);
    }
  }
}
