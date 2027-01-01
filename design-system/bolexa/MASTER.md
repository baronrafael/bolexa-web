# Bolexa · Sistema de diseño

Comprador, organizador y control de acceso comparten los estilos de [src/styles.scss](../../src/styles.scss), los componentes de [shared/ui](../../src/app/shared/ui) y los [campos de formulario](../../src/app/shared/form-fields). La página gestiona los datos y las acciones. Los componentes de presentación reciben valores y comunican los cambios.

| Archivo                                         | Responsabilidad                                                            |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| [Tema](../../src/styles/_theme.scss)            | Colores, tipografía, tamaños, radios, foco y duración de las transiciones. |
| [Base](../../src/styles/_base.scss)             | Jerarquía, página, paneles, grupos de datos, tablas y movimiento reducido. |
| [Controles](../../src/styles/_controls.scss)    | Botones, formularios, buscadores, menús y sus estados.                     |
| [Navegación](../../src/styles/_navigation.scss) | Marca, cabeceras, navegación activa, barras de compra y áreas seguras.     |

## Identidad y color

Las dos bandas de la «x» evocan una pulsera de acceso. Usa el [nombre dibujado](../../public/bolexa-wordmark.svg) en la cabecera pública, el panel de organización, Scan, los mensajes de recuperación y el visor QR. En el [icono de pestaña](../../public/bolexa.svg) la separación entre bandas mide aproximadamente 1,1 px al mostrarse a 16 px. Usa esta variante en espacios pequeños y conserva el dibujo original en el nombre completo y en el icono de inicio. En una foto ausente usa la [portada de respaldo](../../public/event-cover.svg). Deja el código QR y su margen blanco libres de marcas.

Dentro de `brand-link`, aplica `brand-word` a un elemento que contenga el nombre completo. Así se conserva el texto accesible y se recupera la versión de texto al imprimir o activar colores forzados. La compilación incrusta los dos SVG en el HTML inicial y en la versión sin conexión. El logotipo conserva su tamaño aunque falte la tipografía. Consulta [la guía de identidad](../../DESIGN.md) para ver el sistema completo.

«Nos vemos adentro.» cierra la portada. En la compra y en la puerta, explica el precio, el estado de la entrada y la siguiente acción. La marca por sí sola nunca acredita el pago ni la validez de una entrada.

Usa Onest variable para navegación, precios, controles y lectura. Usa `poster-title` con el atributo `data-poster` de la categoría en la portada, el detalle y sus vistas previas. Los títulos de teatro, conferencias y otros eventos conservan sus mayúsculas originales en Onest. Para conciertos, festivales, fiestas, carreras y deportes, usa Anton en mayúsculas. Las dos familias se sirven en WOFF2 latino desde el mismo origen. Precarga Onest en todas las rutas y Anton solo en las que usan carteles. Usa `font-display: swap` en ambas para que se apliquen aunque la descarga termine después de la primera pintura.

| Uso                                     | Token                        | Color                     |
| --------------------------------------- | ---------------------------- | ------------------------- |
| Fondo, panel y nivel elevado            | base-100, base-200, base-300 | #071619, #0E2024, #162C31 |
| Texto, metadatos y separadores          | base-content, muted, line    | #F8FAFC, #A7BDBE, #284147 |
| Texto secundario y borde destacado      | subtle, line-strong          | #CDDFDE, #39555B          |
| Bordes de campos en reposo y al apuntar | control, control-hover       | #69898E, #92B3B6          |
| Acción, enlace y foco                   | primary, link, focus         | #51EDBA, #7EEECB, #FFDB88 |
| Secundario y acento                     | secondary, accent            | #B9ACFF, #64D7E4          |
| Éxito, aviso y error                    | success, warning, error      | #A1E47B, #FFBD61, #FF8895 |

Usa las clases semánticas de Tailwind como `text-muted` o `border-line`. En SCSS, las variables correspondientes son `var(--color-muted)` y `var(--color-line)`. Para las selecciones usa `var(--surface-selected)`. Usa el color de contenido del tema para el texto de cada botón sólido. Acompaña el color de un estado con una etiqueta explícita.

El menta destaca la marca, la acción principal, las fechas y la navegación activa. Usa tonos neutros para el perfil y los iconos de lugar y hora. Reserva el coral `#FF655D` para el contador de avisos de [app-header-bell](../../src/app/core/layout/header-bell/header-bell.html). Oculta el contador cuando no haya avisos. El ámbar claro señala el foco de teclado. Reserva el violeta y el cian para diferenciar información secundaria. Deja visibles los colores de la foto y oscurece la zona bajo el texto para que se pueda leer. En la portada, el catálogo, la agenda del organizador y el escáner, [app-ticket-date](../../src/app/shared/ui/ticket-date.ts) presenta el día y el mes en una entrada inclinada, con la fecha completa accesible. Usa `tear` en una separación de borde a borde con dos muescas dentro de un panel con recorte. Usa `ticket-edge` cuando solo haga falta la línea discontinua.

## Portada y catálogo

La portada combina un cartel principal con dos alternativas. En escritorio, las alternativas van a la derecha. En móvil, quedan debajo y sus flechas pasan a la izquierda para dejar libres los rostros. Elige imágenes con el motivo hacia la derecha y espacio para leer el título a la izquierda. Al seleccionar otro cartel, el foco pasa a su título después de actualizar el contenido.

La vista inicial y la interactiva usan `billboard` y `home-cover`. Comprueba las dos en los anchos de cambio de columna antes de ajustar un encuadre. En el catálogo, la cuadrícula superpone el título al pie de la imagen y la lista da prioridad a la fecha y la hora. Las dos vistas comparten [app-event-card](../../src/app/shared/ui/event-card/event-card.ts).

## Jerarquía y composición

- Combina `page` con el ancho máximo del contenido. Usa `page-title` para el título principal y `section-title` para los de sección. En las áreas operativas, `workspace-heading` reduce el título y separa el encabezado de los datos.
- La escala base es de 4 px. Separa controles por 8–12 px, agrupa contenido con 16–24 px y deja 32 px entre secciones.
- Usa `panel` para una superficie con borde de 1 px y radio de 16 px. Añade `panel-body` para el espaciado interior. Agrupa métricas con `data-group` y tarjetas de evento con `event-grid`. Reserva la sombra para contenido flotante.
- Usa `numeric` en importes y métricas. Los [formateadores](../../src/app/shared/formatting/formatters.ts) comparten la configuración regional y usan la hora de Caracas por defecto.
- Para comparar series usa [app-bar-chart](../../src/app/shared/ui/bar-chart/bar-chart.ts). La página calcula las barras con `label`, `value` y `percentage` entre 0 y 100. Cada barra muestra su valor en texto y oculta la parte gráfica a los lectores de pantalla.
- Organiza la cabecera con `shell-header` y `shell-actions`. La navegación usa `nav-strip` y `aria-current="page"`. La página activa se distingue también por el subrayado.

## Cabeceras por perfil

- En la zona pública, muestra «Iniciar sesión» al visitante. El comprador tiene acceso a sus entradas y a los avisos sin leer.
- Comparte [app-account-menu](../../src/app/core/layout/account-menu/account-menu.ts) entre las cabeceras pública, de organización y de acceso. Carga el panel al abrirlo. La tecla Escape devuelve el foco al botón.
- En organización prioriza «Crear evento». Mantén «Panel», «Eventos» y «Ventas» en una segunda fila si falta espacio. La campana reúne pagos por revisar de los eventos del organizador.
- En Scan muestra el evento activo, la conexión y el estado de guardado en el dispositivo por separado.
- En la compra deja solo la marca y «Volver al evento». Conserva la selección al regresar y usa los mismos márgenes del contenido en la vista previa y en la pantalla interactiva.

## Interacción y accesibilidad

Usa `btn btn-primary` para la acción principal y `btn btn-outline` o `btn btn-ghost` para las auxiliares. El tamaño táctil de referencia es `--target` (44 px) y la altura mínima de los campos es `--control-height` (48 px). Los campos `input`, `select` y `textarea` se agrupan en `form-control` con etiqueta visible. Marca el campo incorrecto con `aria-invalid="true"` y asocia el mensaje mediante `aria-describedby`. Los errores urgentes usan `role="alert"` y las confirmaciones, `role="status"`.

Para una lectura fallida usa [app-error-state](../../src/app/shared/ui/error-state/error-state.ts). Reintentar vuelve a consultar los datos. Define una salida secundaria con `actionLabel` y `actionLink`. Si la página sustituye su contenido completo por un error o un [estado vacío](../../src/app/shared/ui/empty-state/empty-state.ts), usa `[page]="true"` para presentar su título como h1. Dentro de una sección conserva el h2.

Los diálogos del organizador comparten [estilos de confirmación](../../src/app/features/organizer/components/_confirmation.scss). Abre el diálogo con los datos ya renderizados, enfoca el título y coloca primero la acción que permite volver sin cambios. Comprueba que Escape devuelva el foco al control que lo abrió.

La barra de compra usa `bottom-bar` y respeta el área segura inferior. El contenedor `viewport` permite adaptar la distribución al tamaño del texto. Separa su nombre de la condición con un espacio, como en `@container viewport (width < 40rem)`. Cuando caben menos de 20 rem, la navegación y la compra pasan al flujo de la página para dejar espacio al contenido.

Comprueba teclado, movimiento reducido, títulos largos y anchos de 320 a 1440 px con el texto al 100 % y al 200 %. Ejecuta `npm test -- --watch=false` y `npm run test:e2e`.

## Selección y compra

En la venta directa, usa `formatTicketPrice` para mostrar el precio de una entrada con el servicio incluido desde la primera vista. El presupuesto en USD compara ese mismo importe. Conserva los precios base de la orden y calcula el servicio una vez sobre el subtotal. Evita multiplicar importes finales ya redondeados. La [reventa](../../docs/reventa.md) conserva su propia regla provisional.

El [plano](../../src/app/shared/ui/zone-map/zone-map.ts) y la lista muestran la misma [selección](../../src/app/features/consumer/ticket-selection.ts). En las zonas sin numerar se puede sumar o restar sin salir del plano. Las zonas numeradas llevan el foco a las butacas. Distingue los estados de disponibilidad con texto además del color y respeta la preferencia de movimiento reducido.

Usa [app-order-summary](../../src/app/shared/ui/order-summary/order-summary.ts) para compartir cantidades, butacas, servicio y total entre evento, compra y confirmación. En la compra móvil, presenta el desglose antes de los datos de contacto. Muestra el precio por entrada y por tipo con servicio incluido cuando su suma coincida con el total. Si se redondeó el servicio sobre el pedido o se aplicó otra tarifa, conserva los precios base y el cargo registrado. Mantén el dominio visible junto al botón de pago y vincúlalo mediante `aria-describedby`. En escritorio, mantenlo junto al formulario. Carga el editor al abrirlo y devuelve el foco a su control al terminar.

En la ficha de evento, sitúa la fecha y la sede sobre una superficie de color sólido. Reserva el espacio de la foto mientras se carga. Mantén los precios del plano y la lista sincronizados, con el servicio incluido. Si se ofrecen butacas contiguas, muestra sus códigos antes de seleccionarlas.

La cartera, la compra y la confirmación comparten [app-event-summary](../../src/app/shared/ui/event-summary/event-summary.ts). Perfil y compra usan [app-payment-choices](../../src/app/features/consumer/payment-choices/payment-choices.ts) con una fila seleccionable por método. La barra de compra contiene el total y la acción principal. Las opciones de revisión y rechazo están junto al formulario de la demo.

## Cuenta del comprador

Alinea a la izquierda los títulos, los controles y los mensajes de las vistas personales. En móvil, la marca y el contenido comparten márgenes de 16 px hasta 374 px, de 20 px a partir de 375 px y de 24 px a partir de 430 px. Al ampliar el texto, deja que los controles pasen a otra línea. Usa [appAccountLink](../../src/app/features/consumer/account-link.ts) sobre un enlace para navegar o un botón para abrir un diálogo. Mantén alineados el icono, el texto y la flecha en Perfil y Mis entradas.

[app-event-summary](../../src/app/shared/ui/event-summary/event-summary.ts) presenta la fecha, la miniatura y el nombre del evento en Mis entradas y Favoritos. Mantén el corazón separado del enlace al evento. Al quitar un favorito, coloca [app-change-notice](../../src/app/shared/ui/change-notice.ts) en su lugar y devuelve el foco al corazón si la persona deshace el cambio.

En Compras muestra la fecha de compra, el importe de la orden y el método de pago cuando conste. Distingue el estado del pago del estado de cada entrada. Una orden pagada puede contener entradas usadas, transferidas o en reventa.

## Confirmación, avisos y seguridad

En la confirmación, separa el estado de la orden del estado de cada entrada. Usa [appTicketRow](../../src/app/features/consumer/ticket-row.ts) en la confirmación y en Mis entradas. Solo muestra un acceso al QR si la orden está pagada y el pase sigue vigente y en manos del comprador. Una entrada transferida conserva su posición en el recibo y queda sin enlace. Toma los importes del recibo guardado.

Usa [appBackLink](../../src/app/features/consumer/back-link.ts) para volver a Mis compras o al Centro de seguridad. Las vistas de poscompra mantienen los márgenes del perfil. En Notificaciones, identifica cada pago por el evento, la fecha, el método y el importe. Al quitar un aviso del filtro Sin leer, lleva el foco al siguiente disponible o a Ver todas.

En la denuncia, presenta juntos el dominio detectado y el de la demo cuando difieran. Nunca abras el enlace recibido. Indica que la comparación se limita al dominio y que el caso solo se guarda en este navegador. Las [rutas de seguridad](../../src/app/features/consumer/security/routes.ts) cargan cada vista al entrar en ella.

## Reventa

Usa [appAccountTabs](../../src/app/features/consumer/account-tabs.ts) para las secciones de cartera y reventa. Conserva el evento al pasar de «Comprar» a «Vender». Agrupa las entradas del mismo evento bajo una sola foto, fecha y sede. Muestra la zona, la butaca o posición, el precio de cada entrada y una acción por fila. Las publicaciones propias se gestionan en «Vender». Si la oferta se cierra, conserva la opción de retirarla y oculta el precio.

Antes de publicar, explica qué ocurre con el QR. Muestra el importe y la acción principal por encima de la navegación inferior en una pantalla de 320 × 680 con el texto predeterminado. El mensaje de pago rechazado debe quedar junto a la opción de volver a intentarlo. Al cambiar de paso, lleva el foco al título. Mantén el foco en el enlace al cambiar de sección.

Separa el recibo del anuncio. El recibo usa el importe de la operación y muestra las acciones de cada participante según la titularidad actual. La [política de precios](../../docs/reventa.md#precio-de-reventa-pendiente) sigue pendiente. La demo local no mueve dinero.

## Acceso

En «Mis entradas» prioriza los eventos de hoy en Caracas y los que siguen en curso después de medianoche. Destaca «Ver QR» únicamente para entradas válidas. Mantén la consulta de titularidad y la reventa después de las entradas. En el escáner, el botón principal cambia de «Abrir cámara» a «Validar código» al introducir un código. Registrar el ingreso requiere confirmación.

En el [detalle de la entrada](../../src/app/features/consumer/ticket-detail/ticket-detail.ts) usa la versión principal de `app-event-summary`. Alinea los datos a la izquierda y centra el QR, con espacio blanco alrededor y sin solaparse con la navegación. Comparte [app-ticket-pager](../../src/app/shared/ui/qr-ticket-card/ticket-pager.ts) entre la ficha y el visor para recorrer las entradas válidas del mismo evento. Oculta el código manual al cambiar de entrada.

Al transferir, identifica la entrada y pide que se elija una cuenta cada vez que se abre el diálogo. Explica cuándo dejará de funcionar el QR. Mientras haya invitaciones por responder, muestra las acciones de aceptar y rechazar y omite el mensaje de lista vacía.

## Rendimiento

Importa cada componente desde su archivo para mantener la carga por ruta. Los tres estados de página se pueden importar juntos desde `shared/ui/page-states`. Activa solo los módulos de daisyUI necesarios en el tema.

Pasa la URL original a [appEventCover](../../src/app/shared/ui/event-cover.ts). Elige `coverSize` según el uso de la foto (`hero`, `poster` por defecto, `card`, `pass` para la ficha de acceso y los carteles secundarios o `thumbnail` para las miniaturas) e indica en `sizes` el ancho que ocupará en pantalla. Reserva su espacio antes de descargarla y asigna prioridad alta solo a la foto principal. En el catálogo, aplaza la foto hasta que la tarjeta se acerque al área visible. El título, la fecha y el enlace deben estar disponibles desde el principio.

Las ilustraciones de Caracas Music Fest, Lecheria 10K y Noches de Stand-Up se generaron para la demo. Cada una tiene variantes AVIF de 160, 320, 384, 768 y 1280 px en `public/covers`. Las URL de la demo anterior siguen sirviendo de identificadores para las cuentas existentes. [cover-sources](../../src/app/shared/ui/cover-sources.ts) las asocia con los recursos locales tanto para el HTML prerenderizado como para el navegador.

Usa `appPrepareEvent` en los enlaces de descubrimiento. Al recibir el foco o el puntero, se prepara la ficha. Al seleccionar entradas, se prepara la compra. Estas descargas anticipadas se omiten en 2G y con ahorro de datos. En la navegación pública, anima solo la opacidad del contenido entrante con `--duration-ui`. Evita capturar la pantalla anterior o desplazar la barra fija de compra. Conserva el foco al cambiar cantidades y evita animar los filtros, los cambios de perfil y la navegación con movimiento reducido.

La compilación avisa a partir de 350 kB iniciales o 70 kB de estilos y falla al superar 380 kB u 80 kB respectivamente. Son tamaños sin comprimir. Para medir las descargas y el tiempo de presentación en móvil, consulta [las pruebas de rendimiento](../../README.md#performance-checks).

[Patrón del catálogo](pages/events-list.md) · [Ventas y control de acceso](pages/operations.md)
