import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { SeatHoldService } from './seat-hold';
import type { Seats } from '../../data-access/seating';
@Component({
  selector: 'app-hold-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hold.notice()) {
      <p class="text-warning text-sm mb-2" role="alert">{{ hold.notice() }}</p>
    }
    @if (hold.expired()) {
      <div class="line text-warning">
        <span role="alert">Reserva vencida</span>
        <button type="button" class="text-link font-bold min-h-11" (click)="hold.reserve(seats())">
          Volver a reservar
        </button>
      </div>
    } @else if (hold.remaining()) {
      <div class="line" [class.text-warning]="hold.remaining() <= 60">
        <span>Reserva local de butacas</span>
        <strong class="numeric" role="timer" aria-label="Tiempo restante">{{ hold.time() }}</strong>
      </div>
      @if (hold.remaining() <= 60) {
        <span class="sr-only" role="status">Queda un minuto o menos de reserva.</span>
      }
    }
  `,
  styles: [
    `
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        font-size: 0.84rem;
        max-width: 44rem;
        margin: 0 auto 0.5rem;
        border-bottom: 1px solid var(--color-line);
        padding-bottom: 0.45rem;
      }
      .line strong {
        font-size: 1rem;
      }
    `,
  ],
})
export class HoldStatus {
  protected readonly hold = inject(SeatHoldService);
  readonly seats = input.required<Seats>();
}
