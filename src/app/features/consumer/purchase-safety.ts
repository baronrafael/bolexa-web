import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-purchase-safety',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="text-sm leading-6 text-muted" aria-label="Cómo evitar estafas">
      <strong class="text-base-content">Evita las páginas falsas.</strong>
      Escribe <strong class="text-base-content">bolexa.netlify.app</strong> en el navegador. Esta
      demo nunca te pedirá dinero.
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
    </aside>
  `,
})
export class PurchaseSafety {}
