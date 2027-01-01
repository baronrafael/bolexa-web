import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLabels } from '../../core/content/app-labels';

@Component({
  selector: 'app-purchase-safety',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="text-sm leading-6 text-muted" aria-label="Cómo evitar estafas">
      <strong class="text-base-content">Evita las páginas falsas.</strong>
      @if (showDomain()) {
        Comprueba que estás en <strong class="text-base-content">{{ domain }}</strong
        >.
      }
      La demo nunca pide dinero.
      <details>
        <summary class="cursor-pointer py-2.5 text-link font-semibold">Cómo evitar estafas</summary>
        <ul class="list-disc pl-5 space-y-2">
          <li>Comprueba la dirección completa. El logo y el diseño se pueden copiar.</li>
          <li>
            Evita enlaces de pago por mensajes. No envíes dinero, capturas del QR ni códigos de
            acceso.
          </li>
          <li>
            Revisa Mis entradas desde tu cuenta. Una captura o un comprobante de otra persona no
            acredita que seas titular.
          </li>
        </ul>
      </details>
      <a
        class="min-h-11 inline-flex items-center text-link font-semibold"
        routerLink="/security/report"
        >Denunciar una página sospechosa</a
      >
    </aside>
  `,
})
export class PurchaseSafety {
  readonly showDomain = input(true);
  protected readonly domain = appLabels.brand.demoDomain;
}
