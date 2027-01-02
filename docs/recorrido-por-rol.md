# Bolexa · Revisión del frontend por rol y vista

**Siguiente vista · Comprador · Ficha y selección sencilla en [Final de Temporada](https://bolexa.netlify.app/events/final-de-temporada/).** Antes de modificarla, comparar la versión publicada con la propuesta en móvil y escritorio. Usar en ambos lados una entrada General por USD 21,60 con el servicio incluido.

| Rol                | Verificadas en Netlify | Abiertas |  Total |
| ------------------ | ---------------------: | -------: | -----: |
| Comprador          |                      4 |       31 |     35 |
| Visitante          |                      0 |        5 |      5 |
| Organizador        |                      0 |       12 |     12 |
| Personal de acceso |                      0 |        7 |      7 |
| **Total**          |                  **4** |   **55** | **59** |

Cada casilla representa una vista o una interacción que se puede revisar por separado, incluso cuando comparte dirección con otra. Una casilla abierta indica que falta revisar esa experiencia en esta ronda. Muchas ya funcionan en la demo.

## Cómo cerrar una vista

1. Entrar con el rol indicado y revisar la experiencia actual en móvil y escritorio.
2. **Antes de implementar, mostrar siempre dos comparativas lado a lado**. Una en móvil y otra en escritorio, con la vista publicada a la izquierda y la propuesta a la derecha. Usar el mismo rol, datos, estado y tamaño de pantalla en cada pareja. Guardar ambas comparativas en el historial. Si la propuesta ya está aprobada, respetarla.
3. Integrar la vista y comprobar los estados relevantes, incluidos carga, ausencia de datos, error y recuperación. Revisar teclado, texto ampliado, conexión lenta y permisos.
4. Probar la acción principal, la vuelta atrás y el paso a la pantalla siguiente. Verificar los límites de rendimiento, incluido el paquete inicial inferior a 350 kB.
5. Al publicar, comprobar la misma vista en Netlify en móvil y escritorio. Registrar el commit, las pruebas y cualquier limitación antes de marcarla como cerrada. Actualizar las cuentas y la siguiente vista. Completar un rol antes de pasar al siguiente.

## Mejoras anteriores a esta ronda

Estos hitos ya forman parte de la demo. Las casillas miden el avance de la revisión visual actual.

- **Comprador.** Se mejoraron el descubrimiento, los precios con servicio y el acceso al QR ([fc87be8](https://github.com/baronrafael/bolexa-web/commit/fc87be8)), la reventa simulada ([bbdb114](https://github.com/baronrafael/bolexa-web/commit/bbdb114)), las denuncias y la titularidad ([ed8676e](https://github.com/baronrafael/bolexa-web/commit/ed8676e)).
- **Compra.** Se incorporó el turno de venta ([8ed8495](https://github.com/baronrafael/bolexa-web/commit/8ed8495)) y se mejoraron la recuperación entre pestañas ([c864c16](https://github.com/baronrafael/bolexa-web/commit/c864c16)) y la confirmación del pago ([e030d8c](https://github.com/baronrafael/bolexa-web/commit/e030d8c)).
- **Entradas y acceso.** Se probaron transferencias y validación en varios tamaños de pantalla ([ace4cb8](https://github.com/baronrafael/bolexa-web/commit/ace4cb8)). Se añadió la consulta sin conexión ([b4013f0](https://github.com/baronrafael/bolexa-web/commit/b4013f0)) y se reforzó el acceso desde el navegador ([7db9a17](https://github.com/baronrafael/bolexa-web/commit/7db9a17)).
- **Organizador y personal de acceso.** Se incorporaron la comparación de ventas y la edición móvil ([a62bb04](https://github.com/baronrafael/bolexa-web/commit/a62bb04)), el escaneo y la búsqueda de asistentes ([deb2169](https://github.com/baronrafael/bolexa-web/commit/deb2169)).
- **Base compartida.** Se unificaron selección, campos del comprador y totales ([8059852](https://github.com/baronrafael/bolexa-web/commit/8059852)). Se optimizaron imágenes y navegación ([d202740](https://github.com/baronrafael/bolexa-web/commit/d202740)), las páginas públicas ([a40ac83](https://github.com/baronrafael/bolexa-web/commit/a40ac83)) y la carga inicial del lector QR ([8973755](https://github.com/baronrafael/bolexa-web/commit/8973755)).

## Historial de la revisión visual

| Entrega                                                                                                                  | Qué cambió                                                                                                                                                                                                            | Comprobación                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Base compartida · [f6e6353](https://github.com/baronrafael/bolexa-web/commit/f6e6353)                                    | Identidad visual, cabeceras, navegación y selector de roles.                                                                                                                                                          | Hito previo a esta ronda. La navegación compartida se comprueba en cada rol y no suma casillas.                                       |
| 01–02 · Comprador · [ec7133f](https://github.com/baronrafael/bolexa-web/commit/ec7133f7db55970f3caa976789bdfafb2bdaf1b7) | Ficha y espera de Caracas Music Fest. Precios finales y detalles de las zonas antes de entrar a la fila.                                                                                                              | Netlify en móvil y escritorio. Se probaron favoritos, compartir, recarga, varias pestañas y reconexión.                               |
| 03 · Comprador · [f992dca](https://github.com/baronrafael/bolexa-web/commit/f992dcaeccc52383b49a238c83977ef22b8c4bd5)    | Selección por zonas después de aceptar el turno. [Actual y propuesta en móvil](vistas/seleccion-zonas/movil.jpg) y [en escritorio](vistas/seleccion-zonas/escritorio.jpg).                                            | Misma venta sin entradas elegidas, a 390 × 844 y 1440 × 900. La izquierda corresponde a `ec7133f` y la derecha al prototipo aprobado. |
| 04 · Comprador · [1680202](https://github.com/baronrafael/bolexa-web/commit/16802022d63a47480867678167599a48f90735ed)    | Plano completo, sugerencias para hasta seis personas, cambio confirmado y entradas de General. [Comparación en móvil](vistas/butacas-numeradas/movil.jpg) y [en escritorio](vistas/butacas-numeradas/escritorio.jpg). | B3 y B4 por USD 56,16 con el servicio incluido. A la izquierda está la versión publicada de `e62fb93` y a la derecha el prototipo.    |

### Comprobación de la vista 03

La selección publicada con dos General y una VIP se puede consultar en [móvil](vistas/seleccion-zonas/movil-netlify.png) y [escritorio](vistas/seleccion-zonas/escritorio-netlify.png).

- En [Netlify](https://bolexa.netlify.app/events/caracas-music-fest/), se completó la fila en tiempo real y se hizo una compra simulada en Chrome con pantalla táctil emulada de 390 × 844 y escritorio de 1440 × 900. Consultar VIP mantuvo dos General por USD 75,60. Sumar una VIP dio USD 156,60 con USD 11,60 de servicio incluido.
- La recarga y la vuelta desde el pago conservaron las cantidades y el vencimiento. El recibo mostró el mismo total, con tres entradas. Se abrió y amplió un QR. La fila, el inventario y el pago usan datos de demostración. La verificación se hizo en navegadores de escritorio y con emulación móvil.
- En local pasaron 293 pruebas unitarias, 80 recorridos de navegador en Chrome y 10 en WebKit móvil y Firefox de escritorio. Se cubrieron pérdida de conexión, teclado, ampliación del plano, límites y texto al 200 %. [Pruebas de regresión](../e2e/zone-selection.spec.ts).
- El paquete inicial pesa 348,66 kB. En tres recorridos locales con 4 Mbps, 80 ms de latencia y CPU ralentizada cuatro veces, las medianas fueron de 86 ms desde la aceptación del turno hasta la selección y de 154 ms de la selección a la compra.

### Comprobación de la vista 04

Antes de implementar se compararon la versión publicada y la propuesta a 390 × 844 y 1440 × 900. El estado sin entradas también se guardó en [móvil](vistas/butacas-numeradas/movil-inicio.jpg) y [escritorio](vistas/butacas-numeradas/escritorio-inicio.jpg).

- En [Netlify](https://bolexa.netlify.app/events/noches-de-stand-up/) se eligieron B3 y B4 en [Chrome con móvil táctil emulado](vistas/butacas-numeradas/movil-netlify.png) y en [escritorio](vistas/butacas-numeradas/escritorio-netlify.png). Una entrada de General elevó el total a USD 75,60, con USD 5,60 de servicio. Recargar y volver desde el pago conservaron la selección y el plazo. El recibo de prueba incluyó tres entradas y se abrió el QR de B3.
- Pasaron 293 pruebas unitarias y 136 recorridos locales de navegador, incluidos 118 en Chrome y 18 en WebKit móvil y Firefox de escritorio. Se comprobaron los cuatro roles y el inicio con y sin JavaScript. En Netlify pasaron los 12 casos de butacas en Chrome móvil emulado y escritorio.
- Se muestran las 32 butacas de Platea en seis filas. La última tiene dos asientos. El comprador puede tocar el plano o elegir una sugerencia de una a seis personas. Si ya tiene butacas, confirmar el cambio conserva el vencimiento. Se mantiene la edición paginada durante el pago.
- La reserva local de diez minutos se comparte entre pestañas del mismo navegador. Al vencer se liberan solo las butacas. Falta coordinar el inventario entre dispositivos en el futuro servidor. La venta se simula sin cargos reales.
- Las [pruebas de regresión](../e2e/seat-selection.spec.ts) incluyen toques rápidos, cancelación y reapertura inmediata, recarga, pérdida de conexión, vencimiento y texto al 200 %. A 320 × 680 se ve la fila F y se puede desplazar la página para acceder a General. A 360 × 740 y 390 × 844 también se ve el contador sin desplazar la pantalla.
- Se comparó la primera imagen con la vista interactiva en cinco anchos de 320 a 1440 px. La posición y las dimensiones del título variaron menos de 1 px. En tres cargas locales en Chrome a 390 × 844, con la foto real, 4 Mbps, 80 ms de latencia y CPU ralentizada cuatro veces, las medianas fueron 1,31 s hasta el primer contenido, 2,13 s hasta dibujar el plano, 171 ms al elegir dos butacas y 133 ms de «Continuar» al formulario.
- El paquete inicial pesa 348,95 kB. La ruta de butacas transfiere 152,8 kB comprimidos de scripts y estilos, con la carga inicial incluida.

Las dos primeras vistas preceden al registro de comparativas. Las sucesivas conservarán sus imágenes originales al publicarse una nueva versión.

## 1. Comprador

Usar una cuenta que empieza sin compras y otra con entradas. El selector adapta los accesos a la situación de cada cuenta. Para transferencias, revisar ambos lados con Andrea y Lucía.

### Compra

- [x] Ficha previa a la fila de [Caracas Music Fest](https://bolexa.netlify.app/events/caracas-music-fest/). Se verificaron precios finales, zonas, favoritos y enlace compartido en `ec7133f`.
- [x] Sala de espera, puesto y aviso de turno. Se verificaron recarga, segunda pestaña y reconexión en `ec7133f`.
- [x] **Selección por zonas** en `/events/caracas-music-fest` al aceptar el turno. Verificada en Netlify con la cuenta de comprador en móvil y escritorio en `f992dca`.
- [x] **Selección por butacas** en [Noches de Stand-Up](https://bolexa.netlify.app/events/noches-de-stand-up/). Verificada en Netlify en móvil y escritorio en `1680202`.
- [ ] Ficha y selección sencilla de [Final de Temporada](https://bolexa.netlify.app/events/final-de-temporada/), sin plano ni fila.
- [ ] Datos de contacto y edición de la selección en `/checkout/:eventId`.
- [ ] Método de pago, referencia y total en la misma compra.
- [ ] Resultado pendiente, en revisión o rechazado. Recuperar la compra sin duplicar la orden.
- [ ] Confirmación y recibo en `/checkout/:eventId/confirmation/:orderId`.

**Prueba de selección por zonas.** Entrar en la fila y aceptar el turno. Sumar dos General y comprobar que el total es USD 75,60. Consultar VIP y verificar que sigue habiendo dos General. Añadir una VIP y comprobar que el total pasa a USD 156,60. Continuar, volver y confirmar que se conservan las cantidades, los precios con servicio y el plazo original. Repetir con teclado y pantalla táctil.

### Entradas y transferencias

- [ ] Entradas activas y estado vacío en `/my-tickets`.
- [ ] Compras en `/my-tickets?vista=compras`.
- [ ] Historial en `/my-tickets?vista=historial`.
- [ ] Entrada individual, titular y estado en `/my-tickets/:ticketId`.
- [ ] QR ampliado, código manual y cambio de entrada.
- [ ] Apertura y recuperación de la entrada sin conexión.
- [ ] Envío de una invitación y cancelación desde la entrada.
- [ ] Recepción, aceptación o rechazo desde Mis entradas. Comprobar quién puede mostrar el QR después del cambio.

### Reventa y seguridad

- [ ] Ofertas disponibles en `/resale`.
- [ ] Inventario para vender en `/resale?vista=vender`.
- [ ] Publicación o retirada en `/resale?ticket=…`.
- [ ] Revisión de una oferta en `/resale?offer=…`.
- [ ] Recibo de comprador y vendedor en `/resale?recibo=…`.
- [ ] Centro de seguridad en `/security`.
- [ ] Denuncia de una página en `/security/report`.
- [ ] Historial de titularidad en `/security/history`.
- [ ] Apertura de una incidencia en `/security/new`.
- [ ] Seguimiento y resolución en `/security/incidents/:id`.

Sigue pendiente [quién fija el precio de reventa](reventa.md). El importe fijo de la demo es provisional.

### Descubrimiento y cuenta

- [ ] Inicio desde la navegación de comprador en `/`.
- [ ] Exploración, búsqueda y filtros en `/events`.
- [ ] Favoritos en `/favorites`.
- [ ] Notificaciones en `/notifications`.
- [ ] Mi perfil y preferencias en `/profile`.
- [ ] Edición de datos en `/profile/edit`.
- [ ] Método de pago preferido en `/profile/payment`.
- [ ] Vende tu evento en `/sell`.

## 2. Visitante

Revisar las diferencias de las pantallas públicas al entrar sin cuenta. Mantener los componentes compartidos.

- [ ] Inicio de consulta en `/`.
- [ ] Catálogo en `/events`.
- [ ] Ficha de consulta en `/events/:eventSlug`. Al elegir comprador, recuperar el evento y los filtros.
- [ ] Información para vender eventos en `/sell`.
- [ ] Acceso denegado en `/access-denied` y regreso a una vista permitida.

## 3. Organizador

- [ ] Panel en `/organizer/dashboard`.
- [ ] Mis eventos en `/organizer/events`.
- [ ] Creación en `/organizer/events/new`.
- [ ] Gestión en `/organizer/events/:eventId`.
- [ ] Edición en `/organizer/events/:eventId/edit`.
- [ ] Tipos de entrada, aforo y plano en `/organizer/events/:eventId/ticket-types`.
- [ ] Órdenes en `/organizer/events/:eventId/orders`.
- [ ] Revisión manual de un pago desde la orden.
- [ ] Asistentes en `/organizer/events/:eventId/attendees`.
- [ ] Reportes en `/organizer/events/:eventId/reports`.
- [ ] Notificaciones en `/organizer/notifications`.
- [ ] Perfil del organizador en `/profile`.

## 4. Personal de acceso

- [ ] Selector de evento en `/scan/events`.
- [ ] Resumen en `/scan/events/:eventId`.
- [ ] Cámara, permisos y lectura QR en `/scan/events/:eventId/scanner`.
- [ ] Resultado de validación. Distinguir entrada válida, ya usada, inválida o de otro evento.
- [ ] Búsqueda manual en `/scan/events/:eventId/attendees`.
- [ ] Control de ingresos en `/scan/events/:eventId/stats`.
- [ ] Perfil del personal de acceso en `/profile`.

## Comprobaciones compartidas

En cada cambio de rol, comprobar el selector en `/demo`, la recarga de `/`, la navegación de vuelta y el acceso directo a una vista ajena. Revisar también la página no encontrada. Probar una pantalla compartida desde otro rol sirve para detectar regresiones sin abrir otra línea de rediseño.

Las rutas se pueden contrastar con [la navegación principal](../src/app/app.routes.ts), [perfil](../src/app/features/consumer/profile/profile.routes.ts), [seguridad](../src/app/features/consumer/security/routes.ts), [organización](../src/app/features/organizer/organizer.routes.ts) y [acceso](../src/app/features/scanner/scanner.routes.ts).
