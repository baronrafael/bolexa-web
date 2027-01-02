import { Component, ChangeDetectionStrategy, input } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-checkout-progress',
  styleUrl: './checkout-progress.scss',
  templateUrl: './checkout-progress.html',
})
export class CheckoutProgress {
  readonly step = input.required<1 | 2 | 3>();
  protected readonly labels = ['Entradas', 'Datos y pago', 'Confirmación'];
}
