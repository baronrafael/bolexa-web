# Bolexa · Auditoría de consistencia visual

> Los doce hallazgos se corrigieron después de esta revisión. Consulta las [correcciones y pruebas locales](correcciones-auditoria-visual.md).

**Resultado de la revisión original — 13/20.** La marca, la tipografía y la jerarquía de los recorridos principales se reconocen como un mismo producto. Queda pendiente la aprobación de la experiencia completa. El bloqueo más importante aparece cuando falla la descarga de una página al entrar desde un enlace. Las otras prioridades son la visibilidad del foco, la validación del inventario y la distribución adaptable del portal.

Este informe describe la compilación de producción local de la demo. Incluye la compra, la cuenta, la transferencia, la reventa, la seguridad, la gestión del evento y el control de acceso. Las pruebas con fallos y las variaciones de estilo se ejecutaron en sesiones aisladas. No se modificó el código de la aplicación.

## Evaluación

| Dimensión                 | Puntos sobre 4 | Evidencia principal                                                                                       |
| ------------------------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| Accesibilidad             | 2              | Foco fuera de la vista en categorías y pagos, avisos de precio sin asociación.                            |
| Rendimiento               | 3              | Las 13 rutas cumplen los límites. La primera imagen de carga no siempre representa el destino.            |
| Tema y tipografía         | 3              | Color y jerarquía coherentes, con diferencias de superficie en diálogos y en la prioridad de reintento.   |
| Adaptación a pantallas    | 3              | Sin desbordamiento global en 561 comprobaciones. Hay pérdidas locales de legibilidad al ampliar el texto. |
| Integridad de la interfaz | 2              | Fallo de recuperación al entrar por enlace directo y reglas de diseño que no llegan a aplicarse.          |
| **Total**                 | **13/20**      | **Aceptable, con trabajo prioritario antes de publicar**                                                  |

La escala va de 0 (no funciona) a 4 (resuelto de forma consistente). La puntuación expresa un juicio de diseño y uso. No equivale a un porcentaje de pruebas aprobadas ni a una certificación de accesibilidad.

## Orden de trabajo

| Prioridad | Cantidad | Motivo                                                                  |
| --------- | -------: | ----------------------------------------------------------------------- |
| P0        |        1 | El fallo simulado impide continuar en la página solicitada.             |
| P1        |        4 | Dificultad importante de operación, lectura o navegación por teclado.   |
| P2        |        5 | Inconsistencias que admiten una alternativa o requieren esfuerzo extra. |
| P3        |        2 | Acabados visuales que se pueden armonizar sin cambiar el flujo.         |

1. **Recuperar el destino al fallar la carga** (01). El reintento debe preservar la selección y la referencia de la orden.
2. **Proteger tareas sensibles** (02–05). Comprobar el foco de los pagos, los errores de precio, las columnas y las categorías. Repetir las pruebas con teclado y texto ampliado.
3. **Usar los mismos criterios en los tres perfiles** (06–10). Resolver las zonas con nombres largos, los estados de carga y error, los encabezados y las áreas de toque.
4. **Pulir y comprobar de nuevo** (11–12). Comparar los diálogos y márgenes y repetir la matriz visual y las mediciones de rendimiento.

## Hallazgos verificables

### 01 · P0 · Una descarga fallida deja la pantalla vacía

**Carga inicial · Integridad**

Interrumpí la descarga del módulo de Perfil, Compra, Órdenes y Escáner al entrar por enlace directo. En los cuatro casos desapareció la pantalla de carga, la URL cambió a / y solo quedó el enlace de salto, invisible en reposo. Al recuperar la red y recargar apareció Inicio.

**Cambio recomendado**

Gestionar el fallo de navegación inicial y el del arranque. Conservar el destino y ofrecer «Reintentar» y «Volver al inicio» en una vista que pueda mostrarse sin el módulo ausente. Evitar recargas automáticas repetidas.

**Cómo verificarlo**

Bloquear solo el módulo de la vista local, abrir su enlace y restablecer la descarga. El reintento debe volver al destino y conservar los parámetros, sin simular otro pago.

[src/main.ts:6](../src/main.ts#L6) · [src/app/app.config.ts:15](../src/app/app.config.ts#L15) · [src/index.html:37](../src/index.html#L37)

### 02 · P1 · El foco de aprobación queda fuera del diálogo

**Órdenes · Accesibilidad**

Al abrir «Aprobar pago» con teclado y texto al 200 %, el foco está en «Volver». En 320 × 680 su borde superior queda a 1.183 px y el diálogo termina a 646 px. El primer Tab lleva directamente a confirmar. En 390 × 800 el foco inicial también queda oculto.

**Cambio recomendado**

Mostrar el diálogo con la información de la orden ya renderizada. Situar el foco inicial en el título visible y dejar primero la acción segura en el recorrido. Al cerrar, devolver el foco al botón original.

**Cómo verificarlo**

Abrir la aprobación y el rechazo con teclado a 320 y 390 px con texto al 200 %. El primer foco debe verse sin desplazamiento. Tab debe llegar a Volver antes de confirmar y Escape debe regresar a la orden.

[src/app/features/organizer/orders/orders.ts:185](../src/app/features/organizer/orders/orders.ts#L185) · [src/app/features/organizer/orders/orders.html:124,150](../src/app/features/organizer/orders/orders.html#L124)

### 03 · P1 · El mensaje de precio queda lejos del campo

**Editor de eventos · Formularios**

Al editar el evento de ejemplo, introduje −1 en el primer precio y pulsé «Revisar cambios». A 390 px el campo recibió el foco en y = 376 y el aviso de inventario comenzó en y = 1.785. El control carece de aria-describedby y la explicación se repite en amarillo y rojo bajo las zonas.

**Cambio recomendado**

Mostrar el error en la fila de la entrada afectada y vincularlo al campo como en Perfil. Reservar un único aviso general para problemas del conjunto, como el aforo.

**Cómo verificarlo**

Probar un precio negativo, tres decimales y cupos insuficientes. El motivo debe verse junto al campo y anunciarse una vez. Al corregir el valor, desaparece.

[src/app/features/organizer/event-form/ticket-tier-editor/ticket-tier-editor.html:25–55](../src/app/features/organizer/event-form/ticket-tier-editor/ticket-tier-editor.html#L25) · [src/app/features/organizer/event-form/event-form.html:284–310](../src/app/features/organizer/event-form/event-form.html#L284) · [src/app/features/organizer/event-form/zone-editor/zone-editor.html:51](../src/app/features/organizer/event-form/zone-editor/zone-editor.html#L51)

### 04 · P1 · Trece reglas adaptables no se activan

**Organizador · Diseño adaptable**

Cinco archivos escriben @container viewport( sin espacio. Chrome no reconoce el nombre del contenedor. En 1.440 px el inventario y los gráficos usan una columna de 1.124 px. Al añadir solo el espacio en la pestaña de prueba, el inventario recuperó columnas de 591 y 501 px, y los reportes dos de 542 px. En el editor a 390 px con texto al 200 % se eliminaron 792 px de desplazamiento interno.

**Cambio recomendado**

Corregir la sintaxis a @container viewport ( en los cinco archivos. Probar la distribución interna, además del ancho total de la página.

**Cómo verificarlo**

Comprobar dos columnas de inventario y reportes a 1.440 px, dos columnas de accesos del editor a 320 px con texto al 200 % y una sola superficie de desplazamiento en vista previa móvil.

[src/app/features/organizer/ticket-types/ticket-types.scss:65,79,93](../src/app/features/organizer/ticket-types/ticket-types.scss#L65) · [src/app/features/organizer/reports/reports.scss:62,67](../src/app/features/organizer/reports/reports.scss#L62) · [src/app/features/organizer/components/\_totals.scss:24,33,41](../src/app/features/organizer/components/_totals.scss#L24) · [src/app/features/organizer/event-form/event-form.scss:191,200,228](../src/app/features/organizer/event-form/event-form.scss#L191) · [src/app/features/organizer/event-form/ticket-tier-editor/ticket-tier-editor.scss:43,48](../src/app/features/organizer/event-form/ticket-tier-editor/ticket-tier-editor.scss#L43)

### 05 · P1 · La categoría enfocada queda fuera de pantalla

**Inicio · Accesibilidad**

Al avanzar con Tab en la fila de categorías a 390 px, «Conferencia» comienza en x = 383 y termina en x = 497. Se ve el borde de foco pero quedan fuera las letras. A 320 px pasa con parte de «Teatro». El desplazamiento táctil sí funcionó.

**Cambio recomendado**

Al recibir foco, desplazar solo la tira horizontal lo justo para ver la etiqueta activa y su contorno. Respetar la preferencia de movimiento reducido.

**Cómo verificarlo**

Recorrer todas las categorías con Tab y Mayús + Tab en ambos sentidos. Verificar que cada nombre se ve completo y que el desplazamiento vertical se conserva.

[src/app/features/consumer/home/home.html:132](../src/app/features/consumer/home/home.html#L132) · [src/styles/\_controls.scss:120](../src/styles/_controls.scss#L120) · [src/app/features/consumer/home/home.ts:134](../src/app/features/consumer/home/home.ts#L134)

### 06 · P2 · Los nombres de las zonas se leen en vertical

**Plano por zonas · Diseño adaptable**

A 320 px y texto al 200 %, el orden, las flechas y los espacios dejan 16 px para la etiqueta. «General» ocupa 336 px de alto. La prueba de sintaxis por sí sola no arregla esta fila.

**Cambio recomendado**

Llevar los dos controles a una línea inferior cuando el nombre ya no quepa. Mantener el número de orden junto a la etiqueta.

**Cómo verificarlo**

Probar General y un nombre de varias palabras con texto al 200 %. Deben leerse por palabras y poder reordenarse sin perder el foco.

[src/app/features/organizer/event-form/zone-editor/zone-editor.scss:7](../src/app/features/organizer/event-form/zone-editor/zone-editor.scss#L7) · [src/app/features/organizer/event-form/zone-editor/zone-editor.html:24](../src/app/features/organizer/event-form/zone-editor/zone-editor.html#L24)

### 07 · P2 · Reintentar cambia de aspecto y de prioridad

**Errores de lectura · Integridad**

Al simular un fallo de lectura, Mis entradas usa una alerta con un solo reintento. Confirmación se parece a un estado vacío y destaca «Explorar eventos» en azul antes de reintentar en rojo. En Compra, el botón de reintento toca el borde inferior del panel. Esto confunde la recuperación tras un pago.

**Cambio recomendado**

Unificar el estado recuperable. Ofrecer «Reintentar» como acción principal, una salida secundaria y un texto que distinga recuperar una orden de volver a pagar. Separar acciones y panel al menos 8 px.

**Cómo verificarlo**

Simular la misma lectura fallida en Compra, Confirmación, Mis entradas y Escáner. Revisar que no se pida pagar otra vez y que la opción de volver a consultar se encuentre en el mismo lugar.

[src/app/shared/ui/error-state/error-state.html:1](../src/app/shared/ui/error-state/error-state.html#L1) · [src/app/features/consumer/confirmation/confirmation.html:4](../src/app/features/consumer/confirmation/confirmation.html#L4) · [src/app/features/consumer/checkout-page/checkout-page.html:158](../src/app/features/consumer/checkout-page/checkout-page.html#L158) · [src/app/features/scanner/scanner-page/scanner-page.html:4](../src/app/features/scanner/scanner-page/scanner-page.html#L4)

### 08 · P2 · Perfil y Compra empiezan con la silueta de Inicio

**Primera carga · Rendimiento percibido**

Al retrasar el arranque se ve una reserva de espacio para un cartel y dos tarjetas al abrir Perfil, Mis entradas y Compra. La pantalla final tiene otra composición. Es un cambio perceptible incluso con una mediana de desplazamiento de cero en las rutas medidas.

**Cambio recomendado**

Distinguir Inicio del resto de rutas públicas. Fuera de la cartelera, usar una cabecera estable y una estructura de título y filas que coincida con la página de destino.

**Cómo verificarlo**

Abrir Perfil y Compra en frío. Comparar el primer fotograma con la vista final a 390 y 1.440 px. Mantener los límites de peso y tiempos actuales.

[src/index.html:305–344](../src/index.html#L305) · [src/main.ts:8](../src/main.ts#L8)

### 09 · P2 · Falta una referencia clara para orientarse

**Páginas de error y editor · Accesibilidad**

Cinco vistas de enlace inválido no tienen h1. En Crear y Editar, dos regiones complementarias carecen de nombres que permitan distinguirlas. Son avisos de estructura, no una declaración automática de incumplimiento.

**Cambio recomendado**

Usar un título principal cuando el error sustituye la página completa y mantener h2 en los estados de una sección. Dar nombres distintos a la navegación lateral y a la vista previa.

**Cómo verificarlo**

Comprobar un h1 en evento, orden, entrada, evento de acceso y evento del organizador inexistentes. Verificar nombres únicos en el árbol de accesibilidad de Crear y Editar.

[src/app/shared/ui/empty-state/empty-state.html:27](../src/app/shared/ui/empty-state/empty-state.html#L27) · [src/app/core/layout/organizer-shell/organizer-shell.html:11](../src/app/core/layout/organizer-shell/organizer-shell.html#L11) · [src/app/features/organizer/event-form/event-form.html:293](../src/app/features/organizer/event-form/event-form.html#L293)

### 10 · P2 · Algunos controles quedan por debajo de la meta táctil

**Compra y navegación · Diseño adaptable**

En 320 px las butacas miden unos 35 × 44 px y el enlace Perfil de Compra 31 × 44 px. «Quitar» mide 41 × 44 px en Crear evento. Con tableta a 768 px hay botones de cabecera de 38 px de alto. El sistema de Bolexa apunta a 44 × 44 px. Ninguno de estos ejemplos mide menos de 24 px.

**Cambio recomendado**

Ampliar las zonas pulsables sin superponerlas. En las butacas, comparar la densidad actual con filas desplazables y conservar el indicador de fila.

**Cómo verificarlo**

En 320, 360 y 768 px medir el área efectiva y comprobar que se puede elegir un asiento sin activar el siguiente. Documentar las excepciones que se decidan conservar.

[src/app/shared/ui/seat-grid/seat-grid.scss:167–176](../src/app/shared/ui/seat-grid/seat-grid.scss#L167) · [src/styles/\_controls.scss:24](../src/styles/_controls.scss#L24) · [src/app/features/organizer/event-form/ticket-tier-editor/ticket-tier-editor.html:8](../src/app/features/organizer/event-form/ticket-tier-editor/ticket-tier-editor.html#L8)

### 11 · P3 · Las confirmaciones usan acabados distintos

**Diálogos · Tema**

A 390 px el diálogo de pago tiene radio de 12 px y fondo de página. El de publicación usa 16 px y el fondo de panel. La transferencia se abre como hoja inferior y el QR necesita un área de lectura propia.

**Cambio recomendado**

Compartir borde, fondo, radio y espaciado entre confirmaciones equivalentes. Conservar las variantes funcionales de QR y transferencia.

**Cómo verificarlo**

Superponer las dos confirmaciones en móvil y escritorio. Sus márgenes y superficies deben coincidir sin cambiar el significado del color de las acciones.

[src/app/features/organizer/orders/orders.html:124](../src/app/features/organizer/orders/orders.html#L124) · [src/app/features/organizer/event-form/event-form.scss:58](../src/app/features/organizer/event-form/event-form.scss#L58) · [src/app/features/consumer/ticket-detail/ticket-transfer.scss:4](../src/app/features/consumer/ticket-detail/ticket-transfer.scss#L4)

### 12 · P3 · Dos cabeceras se apartan de los márgenes móviles

**Venta y acceso denegado · Tema**

A 390 px, Perfil y Explorar alinean la marca a 20 px y Vende tu evento y Acceso denegado a 16 px. A 430 px la diferencia sube a 8 px. A 320 px la marca de venta empieza a 8 px y el título a 16 px.

**Cambio recomendado**

Aplicar el margen móvil como regla común de la cabecera. Mantener excepciones explícitas solo donde haya una razón de composición.

**Cómo verificarlo**

Verificar marca y contenido a 320, 390 y 430 px contra los márgenes de 16, 20 y 24 px de la guía de Bolexa.

[src/app/core/layout/public-shell/public-shell.scss:163–186](../src/app/core/layout/public-shell/public-shell.scss#L163) · [src/app/core/layout/public-shell/public-shell.html:3](../src/app/core/layout/public-shell/public-shell.html#L3) · [src/app/features/consumer/sell/sell.html:1](../src/app/features/consumer/sell/sell.html#L1)

## Criterios que conviene conservar

- **Identidad.** El símbolo de entrada, el fondo oscuro, el enlace azul y Outfit conectan los tres perfiles. Anton distingue los carteles. En 390 px, Perfil, Explorar y Compra comparten margen de 20 px y título de 32 px. Los títulos operativos miden alrededor de 29 px. La diferencia deja espacio para la información de trabajo.
- **Jerarquía.** La dirección de lectura de los datos de cuenta empieza a la izquierda. El precio total de la compra destaca y la validación en puerta distingue «Falta confirmar» de «Ingreso registrado». Preservar la confirmación explícita del acceso.
- **Reutilización.** Hay 43 usos de `app-empty-state`, 20 de `app-loading-state`, 13 de `app-error-state` y 4 de `app-action-feedback`. Mantener los componentes compartidos. Diferenciar una lista sin resultados, un dato no disponible, un error transitorio y una acción terminada.
- **Color.** En las hojas SCSS de `src/app` se contaron 13 colores hexadecimales escritos directamente en nueve archivos. Varios pertenecen a velos de fotos, fondos de cámara o QR. Conviene unificar primero las superficies de diálogo y conservar los tratamientos específicos de legibilidad.
- **Teclado y movimiento.** Los diálogos comprobados a 390 px devuelven el foco al cerrarse con Escape. Con movimiento reducido no quedaron animaciones activas en las 51 vistas estables. Las transiciones globales contemplan esta preferencia.
- **Móvil.** El gesto simulado de categorías siguió funcionando después de una cancelación y permitió desplazar la página verticalmente. Se pudo tocar una butaca a 320 px. El objetivo interno de 44 px excede el umbral de 24 px que usa la comprobación automática de tamaño. La diferencia por sí sola no prueba un incumplimiento.

## Cómo se comprobó

Se revisaron [las rutas](../src/app/app.routes.ts), [los estilos compartidos](../src/styles.scss), [el sistema de diseño](../design-system/bolexa/MASTER.md) y los componentes de las tres áreas. El inventario incluyó 323 archivos de aplicación de tipo TS, HTML o SCSS sin las pruebas unitarias. Se compiló el proyecto Angular 21.2.17 y se sirvió el resultado desde la máquina local con imágenes de la demo y perfiles ficticios.

| Prueba                              | Cobertura                                                                                                              | Resultado                                                                                                                                                                                                                                                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vistas base y variaciones           | 51 × 8 tamaños, más 51 × 3 con tamaño raíz de texto al 200 %                                                           | 561 comprobaciones. Ninguna necesitó desplazamiento horizontal de toda la página. La medida no detecta por sí sola etiquetas partidas, controles tapados ni paneles con desplazamiento propio.                                                                                     |
| Estados e interacciones             | 20 × 6 configuraciones                                                                                                 | 120 comprobaciones adicionales. Transferencia, QR, errores y guardado de perfil, denuncia e incidencia, publicación, precios, campos de compra, rechazo de pago, validación e ingreso.                                                                                             |
| Reglas automáticas de accesibilidad | 51 vistas y 20 estados a 390 y 1.440 px, 142 ejecuciones con axe                                                       | Cinco páginas sin h1 y dos editores con regiones sin nombre diferenciado. Al centrar Zonas apareció un aviso de tamaño sobre un campo que estaba parcialmente detrás de la barra fija. Con foco y centrado recuperó sus 48 px y dejó de fallar. Se excluyó como defecto de tamaño. |
| Tabulación                          | 1.861 posiciones registradas en 84 recorridos                                                                          | Se volvió a comprobar el recorte horizontal con pausa después de cada Tab. Se probó también la navegación interna de diálogos.                                                                                                                                                     |
| Imágenes                            | Once referencias señaladas en las plantillas                                                                           | Las once usan `appEventCover`. Se comprobó una imagen visible y decodificada por referencia en 390 y 1.440 px. Se descartaron los once avisos de imagen rota.                                                                                                                      |
| Arranque y errores                  | Ocho rutas con arranque detenido, once lecturas fallidas simuladas y cuatro enlaces con el módulo de destino bloqueado | Se distinguieron los fallos al descargar una vista y al leer sus datos. En navegación interna de Perfil a Editar datos, volver a pulsar tras recuperar la red funcionó, aunque el primer fallo no mostró aviso.                                                                    |
| Reglas adaptables                   | Comparación temporal en Chrome, sin guardar estilos                                                                    | Al separar `viewport` y el paréntesis, Chrome identificó el contenedor por nombre. Se midieron las columnas y la altura interna de inventario, reportes, resumen y editor. La prueba no demuestra que el cambio por sí solo resuelva todas las variantes.                          |

Los tamaños fueron 320 × 680, 360 × 740, 390 × 800, 430 × 932, 740 × 360, 768 × 1.024, 1.024 × 768 y 1.440 × 900 px. Se duplicó el tamaño raíz de texto en 320, 390 y 768 px. Esto es distinto del zoom de página. Las pruebas se hicieron en Chrome con pantallas emuladas y eventos táctiles sintéticos. Quedan fuera dispositivos físicos, Safari, Firefox, lectores de pantalla, cambios de tamaño del teclado virtual, pruebas de campo y operaciones reales entre dispositivos.

### Rendimiento observado

Se ejecutó `node scripts/performance.mjs --real-images --operations --check` sobre la compilación local. Son medianas de tres cargas por vista a 390 × 844 px, 4 Mbps de descarga, 80 ms de latencia y CPU cuatro veces más lenta. La primera pintura representa la primera aparición de contenido. La columna principal corresponde al LCP y «Vista» a la aparición del elemento de referencia definido para cada ruta.

| Pantalla   | Primera pintura (ms) | Contenido principal (ms) | Vista (ms) | Desplazamiento |
| ---------- | -------------------: | -----------------------: | ---------: | -------------: |
| Portada    |                 1364 |                     1592 |       2364 |              0 |
| Explorar   |                 1320 |                     1460 |       2109 |              0 |
| Evento     |                 1372 |                     2240 |       2112 |              0 |
| Compra     |                 1340 |                     2140 |       2147 |              0 |
| Ventas     |                 1320 |                     2056 |       1963 |              0 |
| Resumen    |                 1300 |                     2016 |       2019 |              0 |
| Editor     |                 1308 |                     2176 |       2162 |              0 |
| Entradas   |                 1312 |                     1996 |       1916 |              0 |
| Órdenes    |                 1320 |                     2112 |       2110 |              0 |
| Asistentes |                 1304 |                     2048 |       2047 |              0 |
| Reportes   |                 1312 |                     1956 |       1963 |              0 |
| Acceso     |                 1336 |                     1928 |       1929 |              0 |
| Escáner    |                 1292 |                     2172 |       2022 |              0 |

Las trece páginas cumplieron los límites locales. La transición de portada a evento tardó 368 ms y la de evento a compra 282 ms. En la muestra de lectura de QR se registraron tareas de 68, 69 y 80 ms. Son resultados de laboratorio y pueden variar con la carga del equipo. La compilación conserva una advertencia por la dependencia `jsqr` del lector.

## Inventario de vistas

Se ejercitaron los 35 destinos de pantalla, incluidos acceso denegado y la ruta desconocida, y 16 variantes. El detalle de incidencia se midió primero con una referencia inexistente. Se comprobó un caso con datos al simular una denuncia en la demo. El identificador de una ruta no acredita todas sus combinaciones de usuario y contenido.

| N.º | Pantalla                   | Dirección local                                               |
| --: | -------------------------- | ------------------------------------------------------------- |
|   1 | Inicio                     | `/`                                                           |
|   2 | Explorar                   | `/events`                                                     |
|   3 | Evento                     | `/events/caracas-music-fest`                                  |
|   4 | Compra                     | `/checkout/event-caracas-music-fest?tt-cmf-general=1`         |
|   5 | Confirmación               | `/checkout/event-caracas-music-fest/confirmation/order-1001`  |
|   6 | Centro de seguridad        | `/security`                                                   |
|   7 | Denuncia                   | `/security/report`                                            |
|   8 | Nueva incidencia           | `/security/new?ticket=ticket-1001`                            |
|   9 | Titularidad                | `/security/history?ticket=ticket-1001`                        |
|  10 | Incidencia no encontrada   | `/security/incidents/no-existe`                               |
|  11 | Notificaciones             | `/notifications`                                              |
|  12 | Favoritos                  | `/favorites`                                                  |
|  13 | Reventa                    | `/resale`                                                     |
|  14 | Mis entradas               | `/my-tickets`                                                 |
|  15 | Entrada QR                 | `/my-tickets/ticket-1001`                                     |
|  16 | Perfil                     | `/profile`                                                    |
|  17 | Editar datos               | `/profile/edit`                                               |
|  18 | Pago preferido             | `/profile/payment`                                            |
|  19 | Vende tu evento            | `/sell`                                                       |
|  20 | Sin acceso                 | `/access-denied`                                              |
|  21 | Página no encontrada       | `/no-existe`                                                  |
|  22 | Ventas                     | `/organizer/dashboard`                                        |
|  23 | Eventos                    | `/organizer/events`                                           |
|  24 | Crear evento               | `/organizer/events/new`                                       |
|  25 | Resumen                    | `/organizer/events/event-caracas-music-fest`                  |
|  26 | Editar                     | `/organizer/events/event-caracas-music-fest/edit`             |
|  27 | Entradas                   | `/organizer/events/event-caracas-music-fest/ticket-types`     |
|  28 | Órdenes                    | `/organizer/events/event-caracas-music-fest/orders`           |
|  29 | Asistentes                 | `/organizer/events/event-caracas-music-fest/attendees`        |
|  30 | Reportes                   | `/organizer/events/event-caracas-music-fest/reports`          |
|  31 | Eventos de acceso          | `/scan/events`                                                |
|  32 | Ficha de acceso            | `/scan/events/event-caracas-music-fest`                       |
|  33 | Escáner                    | `/scan/events/event-caracas-music-fest/scanner`               |
|  34 | Lista de acceso            | `/scan/events/event-caracas-music-fest/attendees`             |
|  35 | Estadísticas               | `/scan/events/event-caracas-music-fest/stats`                 |
|  36 | Butacas                    | `/events/noches-de-stand-up`                                  |
|  37 | Compras                    | `/my-tickets?vista=compras`                                   |
|  38 | Historial                  | `/my-tickets?vista=historial`                                 |
|  39 | Publicar entrada           | `/resale?ticket=ticket-1001`                                  |
|  40 | Búsqueda vacía             | `/events?search=zzzxxx`                                       |
|  41 | Cartera vacía              | `/my-tickets`                                                 |
|  42 | Evento no encontrado       | `/events/inexistente`                                         |
|  43 | Entrada no encontrada      | `/my-tickets/inexistente`                                     |
|  44 | Compra sin selección       | `/checkout/event-caracas-music-fest`                          |
|  45 | Evento sin órdenes         | `/organizer/events/event-noches-stand-up/orders`              |
|  46 | Sin asistentes             | `/organizer/events/event-noches-stand-up/attendees`           |
|  47 | Sin ventas                 | `/organizer/events/event-noches-stand-up/reports`             |
|  48 | Evento inaccesible         | `/scan/events/inexistente`                                    |
|  49 | Confirmación no encontrada | `/checkout/event-caracas-music-fest/confirmation/inexistente` |
|  50 | Evento ajeno               | `/organizer/events/inexistente`                               |
|  51 | Historial vacío            | `/security/history`                                           |
