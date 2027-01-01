import {
  afterRenderEffect,
  ElementRef,
  viewChild,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  QueueRepository,
  type QueueAction,
} from '../../../data-access/repositories/queue-repository';
import { formatTicketPrice } from '../../../shared/formatting/formatters';
import { availableQuantity } from '../../../data-access/event-availability';
import { catalogFilters, preparePage } from '../../../core/navigation/purchase-pages';
import { EventPoster } from '../event-poster/event-poster';
import { EventDetail } from '../event-detail/event-detail';
import { CheckoutPage } from '../checkout-page/checkout-page';

@Component({
  selector: 'app-sale-queue',
  imports: [RouterLink, EventPoster, EventDetail, CheckoutPage],
  templateUrl: './sale-queue.html',
  styleUrl: './sale-queue.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaleQueue {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap);
  private readonly query = toSignal(this.route.queryParamMap);
  protected readonly queue = inject(QueueRepository);
  protected readonly checkout = computed(() => this.params()?.has('eventId'));
  protected readonly filters = computed(() => catalogFilters(this.query()));
  protected readonly detail = computed(() =>
    this.queue.event(
      this.checkout() ? 'id' : 'slug',
      this.params()?.get(this.checkout() ? 'eventId' : 'eventSlug') ?? '',
    ),
  );
  protected readonly available = availableQuantity;
  protected readonly price = formatTicketPrice;
  protected readonly online = signal(navigator.onLine);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly leaving = signal(false);
  private readonly now = signal(Date.now());
  protected readonly state = computed(() =>
    this.queue.status(this.detail()?.event.id ?? '', this.now()),
  );
  private readonly phase = computed(() => this.state().phase);
  protected readonly seconds = computed(() => {
    const state = this.state();
    return state.until !== undefined
      ? Math.max(0, Math.ceil((state.until - this.now()) / 1000))
      : 0;
  });
  protected readonly time = computed(
    () => Math.floor(this.seconds() / 60) + ':' + String(this.seconds() % 60).padStart(2, '0'),
  );
  protected readonly title = computed(() => {
    switch (this.phase()) {
      case 'welcome':
      case 'lobby':
        return 'Sala de espera';
      case 'line':
        return 'Estás en la fila';
      case 'ready':
        return '¡Es tu turno!';
      case 'interrupted':
        return 'Compra interrumpida';
      case 'used':
        return 'Turno utilizado';
      case 'expired':
        return 'Tu turno venció';
      case 'paused':
        return 'Venta en pausa';
      case 'sold':
        return 'Entradas agotadas';
      default:
        return 'Venta cerrada';
    }
  });

  private readonly editor = viewChild<CheckoutPage>('editor');
  canLeave() {
    return this.editor()?.canLeave() ?? true;
  }
  private readonly purchase = viewChild<unknown, ElementRef<HTMLElement>>('purchase', {
    read: ElementRef,
  });
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  constructor() {
    const nav = inject(Router).currentNavigation();
    const entering = nav?.trigger === 'imperative' && !!nav.previousNavigation && !nav.extras.info;
    const admitted = this.phase() === 'shopping';
    // A deferred page mounts after the shell has handled NavigationEnd.
    afterRenderEffect(() => {
      const main = this.purchase()?.nativeElement.querySelector('main');
      if (!main || (admitted && !entering)) return;
      if (admitted) main.classList.add('page-enter');
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
    afterRenderEffect(() => {
      if (this.phase() === 'expired') this.heading()?.nativeElement.focus();
    });
    effect(() => {
      if (this.phase() === 'ready' && this.online())
        preparePage(this.checkout() ? 'checkout' : 'event');
    });
    effect((cleanup) => {
      if (
        !['lobby', 'line', 'ready', 'shopping', 'processing', 'interrupted'].includes(
          this.phase(),
        ) ||
        !this.online()
      )
        return;
      const clock = setInterval(() => this.now.set(Date.now()), 1000);
      cleanup(() => clearInterval(clock));
    });
  }

  @HostListener('window:online')
  @HostListener('window:offline')
  @HostListener('window:pageshow')
  @HostListener('document:visibilitychange')
  protected refresh() {
    this.online.set(navigator.onLine);
    if (this.online()) {
      this.queue.refresh();
      this.now.set(Date.now());
      this.error.set('');
    }
  }

  protected async act(action: QueueAction) {
    const id = this.detail()?.event.id;
    if (!id || this.busy() || !this.online()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.queue.act(id, action);
      this.now.set(Date.now());
      this.leaving.set(false);
      if (action === 'join') this.heading()?.nativeElement.focus({ preventScroll: true });
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'No pudimos actualizar la fila. Vuelve a intentarlo.',
      );
    } finally {
      this.busy.set(false);
    }
  }
  protected reload() {
    window.location.reload();
  }
}
