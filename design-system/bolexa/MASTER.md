# Bolexa · Sistema de diseño

Comprador, organizador y control de acceso comparten los estilos de [src/styles.scss](../../src/styles.scss), los componentes de [shared/ui](../../src/app/shared/ui) y los [campos de formulario](../../src/app/shared/form-fields). La página gestiona los datos y las acciones. Los componentes de presentación reciben valores y comunican los cambios.

| Archivo                                         | Responsabilidad                                                            |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| [Tema](../../src/styles/_theme.scss)            | Colores, tipografía, tamaños, radios, foco y duración de las transiciones. |
| [Base](../../src/styles/_base.scss)             | Jerarquía, página, paneles, grupos de datos, tablas y movimiento reducido. |
| [Controles](../../src/styles/_controls.scss)    | Botones, formularios, buscadores, menús y sus estados.                     |
| [Navegación](../../src/styles/_navigation.scss) | Marca, cabeceras, navegación activa, barras de compra y áreas seguras.     |

## Identidad y color

El símbolo de entrada con la B se sirve desde `public/bolexa.svg`. Usa `brand-link` junto al nombre visible. La cabecera de carga y la aplicación comparten el mismo símbolo. La compilación incrusta la marca en el HTML para hacerla visible desde el primer fotograma.

Usa Outfit variable para navegación, precios, controles y lectura. Reserva `poster-title` (Anton en mayúsculas) para el nombre del evento sobre la foto de portada y de detalle. Las dos familias se sirven en WOFF2 latino desde el mismo origen. Precarga Outfit en todas las rutas y Anton solo en las que usan carteles. Usa `font-display: swap` en ambas para que se apliquen aunque la descarga termine después de la primera pintura.

| Uso                                     | Token                        | Color                     |
| --------------------------------------- | ---------------------------- | ------------------------- |
| Fondo, panel y nivel elevado            | base-100, base-200, base-300 | #05070D, #0A101C, #111A2B |
| Texto, metadatos y separadores          | base-content, muted, line    | #F8FAFC, #A6B2C7, #2B384F |
| Texto secundario y borde destacado      | subtle, line-strong          | #CBD5E1, #384761          |
| Bordes de campos en reposo y al apuntar | control, control-hover       | #63728A, #8B9CBA          |
| Acción, enlace y foco                   | primary, link, focus         | #389AFF, #73BAFF, #7ECAFF |
| Secundario y acento                     | secondary, accent            | #B39AFF, #23D3EE          |
| Éxito, aviso y error                    | success, warning, error      | #22C55E, #F59E0B, #FF7F8C |

Usa las clases semánticas de Tailwind como `text-muted` o `border-line`. En SCSS, las variables correspondientes son `var(--color-muted)` y `var(--color-line)`. Para las selecciones usa `var(--surface-selected)`. Usa el color de contenido del tema para el texto de cada botón sólido. Acompaña el color de un estado con una etiqueta explícita.

El azul identifica la acción principal. Reserva el violeta y el cian para diferenciar información secundaria. Deja visibles los colores de la foto y oscurece la zona bajo el texto para que se pueda leer. En la portada, el catálogo, la agenda del organizador y el escáner, [app-ticket-date](../../src/app/shared/ui/ticket-date.ts) presenta el día y el mes en una entrada inclinada, con la fecha completa accesible. Usa `tear` en una separación de borde a borde con dos muescas dentro de un panel con recorte. Usa `ticket-edge` cuando solo haga falta la línea discontinua.

## Jerarquía y composición

- Combina `page` con el ancho máximo del contenido. Usa `page-title` para el título principal y `section-title` para los de sección. En las áreas operativas, `workspace-heading` reduce el título y separa el encabezado de los datos.
- La escala base es de 4 px. Separa controles por 8–12 px, agrupa contenido con 16–24 px y deja 32 px entre secciones.
- Usa `panel` para una superficie con borde de 1 px y radio de 16 px. Añade `panel-body` para el espaciado interior. Agrupa métricas con `data-group` y tarjetas de evento con `event-grid`. Reserva la sombra para contenido flotante.
- Usa `numeric` en importes y métricas. Los [formateadores](../../src/app/shared/formatting/formatters.ts) comparten la configuración regional y usan la hora de Caracas por defecto.
- Para comparar series usa [app-bar-chart](../../src/app/shared/ui/bar-chart/bar-chart.ts). La página calcula las barras con `label`, `value` y `percentage` entre 0 y 100. Cada barra muestra su valor en texto y oculta la parte gráfica a los lectores de pantalla.
- Organiza la cabecera con `shell-header` y `shell-actions`. La navegación usa `nav-strip` y `aria-current="page"`. La página activa se distingue también por el subrayado.

## Interacción y accesibilidad

Usa `btn btn-primary` para la acción principal y `btn btn-outline` o `btn btn-ghost` para las auxiliares. El tamaño táctil de referencia es `--target` (44 px) y la altura mínima de los campos es `--control-height` (48 px). Los campos `input`, `select` y `textarea` se agrupan en `form-control` con etiqueta visible. Marca el campo incorrecto con `aria-invalid="true"` y asocia el mensaje mediante `aria-describedby`. Los errores urgentes usan `role="alert"` y las confirmaciones, `role="status"`.

La barra de compra usa `bottom-bar` y respeta el área segura inferior. El contenedor `viewport` permite adaptar la distribución al tamaño del texto. Cuando caben menos de 20 rem, la navegación y la compra pasan al flujo de la página para dejar espacio al contenido.

Comprueba teclado, movimiento reducido, títulos largos y anchos de 320 a 1440 px con el texto al 100 % y al 200 %. Ejecuta `npm test -- --watch=false` y `npm run test:e2e`.

## Selección y compra

En la venta directa, usa `formatTicketPrice` para mostrar el precio de una entrada con el servicio incluido desde la primera vista. El presupuesto en USD compara ese mismo importe. Conserva los precios base de la orden y calcula el servicio una vez sobre el subtotal. Evita multiplicar importes finales ya redondeados. La [reventa](../../docs/reventa.md) conserva su propia regla provisional.

El [plano](../../src/app/shared/ui/zone-map/zone-map.ts) y la lista muestran la misma [selección](../../src/app/features/consumer/ticket-selection.ts). En las zonas sin numerar se puede sumar o restar sin salir del plano. Las zonas numeradas llevan el foco a las butacas. Distingue los estados de disponibilidad con texto además del color y respeta la preferencia de movimiento reducido.

Usa [app-order-summary](../../src/app/shared/ui/order-summary/order-summary.ts) para compartir cantidades, butacas, servicio y total entre evento, compra y confirmación. En la compra móvil, presenta el desglose antes de los datos de contacto. En escritorio, mantenlo junto al formulario. Carga el editor al abrirlo y devuelve el foco a su control al terminar.

## Acceso

En «Mis entradas» prioriza los eventos de hoy en Caracas y los que siguen en curso después de medianoche. Destaca «Ver QR» únicamente para entradas válidas. Mantén la consulta de titularidad y la reventa después de las entradas. En el escáner, el botón principal cambia de «Abrir cámara» a «Validar código» al introducir un código. Registrar el ingreso requiere confirmación.

## Rendimiento

Importa cada componente desde su archivo para mantener la carga por ruta. Los tres estados de página se pueden importar juntos desde `shared/ui/page-states`. Activa solo los módulos de daisyUI necesarios en el tema.

Pasa la URL original a [appEventCover](../../src/app/shared/ui/event-cover.ts). Elige `coverSize` según el uso de la foto (`hero`, `poster` por defecto, `card` o `thumbnail`) e indica en `sizes` el ancho que ocupará en pantalla. Reserva su espacio antes de descargarla y asigna prioridad alta solo a la foto principal. En el catálogo, aplaza la foto hasta que la tarjeta se acerque al área visible. El título, la fecha y el enlace deben estar disponibles desde el principio.

Usa `appPrepareEvent` en los enlaces de descubrimiento. Al recibir el foco o el puntero, se prepara la ficha. Al seleccionar entradas, se prepara la compra. Estas descargas anticipadas se omiten en 2G y con ahorro de datos. La transición entre páginas públicas usa `--duration-ui` en navegadores compatibles. Conserva el foco al cambiar cantidades y evita animar los filtros, los cambios de perfil y la navegación con movimiento reducido.

La compilación avisa a partir de 350 kB iniciales o 70 kB de estilos y falla al superar 380 kB u 80 kB respectivamente. Son tamaños sin comprimir. Para medir las descargas y el tiempo de presentación en móvil, consulta [las pruebas de rendimiento](../../README.md#performance-checks).

[Patrón del catálogo](pages/events-list.md)
