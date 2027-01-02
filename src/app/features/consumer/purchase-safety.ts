import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLabels } from '../../core/content/app-labels';

@Component({
  selector: 'app-purchase-safety',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.checkout]': '!showDomain()' },
  styleUrl: './purchase-safety.scss',
  template: `
    <aside class="text-sm leading-6 text-muted" aria-label="Cómo evitar estafas">
      @if (showDomain()) {
        <strong class="text-base-content">Evita las páginas falsas.</strong>
        Comprueba que estás en <strong class="text-base-content">{{ domain }}</strong
        >. La demo nunca pide dinero.
      } @else {
        <strong>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5ZM8 12l3 3 5-6" />
          </svg>
          La demo nunca pide dinero.
        </strong>
      }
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
