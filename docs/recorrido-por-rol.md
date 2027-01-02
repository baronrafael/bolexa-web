# Bolexa · Revisión del frontend por rol y vista

**Siguiente vista · Comprador · 08 · Resultado pendiente, en revisión o rechazado y recuperación de la compra.** Partir de [Final de Temporada](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1) con Andrea, Pago móvil y una General de USD 21,60. Comparar cada estado publicado a la izquierda y la propuesta correspondiente a la derecha en móvil y escritorio. Verificar los reintentos y la consulta de la orden, sin emitir dos veces.

| Rol                | Verificadas en Netlify | Abiertas |  Total |
| ------------------ | ---------------------: | -------: | -----: |
| Comprador          |                      7 |       28 |     35 |
| Visitante          |                      0 |        5 |      5 |
| Organizador        |                      0 |       12 |     12 |
| Personal de acceso |                      0 |        7 |      7 |
| **Total**          |                  **7** |   **52** | **59** |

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

| Entrega                                                                                                                  | Qué cambió                                                                                                                                                                                                                                                                                                               | Comprobación                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Base compartida · [f6e6353](https://github.com/baronrafael/bolexa-web/commit/f6e6353)                                    | Identidad visual, cabeceras, navegación y selector de roles.                                                                                                                                                                                                                                                             | Hito previo a esta ronda. La navegación compartida se comprueba en cada rol y no suma casillas.                                                                                |
| 01–02 · Comprador · [ec7133f](https://github.com/baronrafael/bolexa-web/commit/ec7133f7db55970f3caa976789bdfafb2bdaf1b7) | Ficha y espera de Caracas Music Fest. Precios finales y detalles de las zonas antes de entrar a la fila.                                                                                                                                                                                                                 | Netlify en móvil y escritorio. Se probaron favoritos, compartir, recarga, varias pestañas y reconexión.                                                                        |
| 03 · Comprador · [f992dca](https://github.com/baronrafael/bolexa-web/commit/f992dcaeccc52383b49a238c83977ef22b8c4bd5)    | Selección por zonas después de aceptar el turno. [Actual y propuesta en móvil](vistas/seleccion-zonas/movil.jpg) y [en escritorio](vistas/seleccion-zonas/escritorio.jpg).                                                                                                                                               | Misma venta sin entradas elegidas, a 390 × 844 y 1440 × 900. La izquierda corresponde a `ec7133f` y la derecha al prototipo aprobado.                                          |
| 04 · Comprador · [1680202](https://github.com/baronrafael/bolexa-web/commit/16802022d63a47480867678167599a48f90735ed)    | Plano completo, sugerencias para hasta seis personas, cambio confirmado y entradas de General. [Comparación en móvil](vistas/butacas-numeradas/movil.jpg) y [en escritorio](vistas/butacas-numeradas/escritorio.jpg).                                                                                                    | B3 y B4 por USD 56,16 con el servicio incluido. A la izquierda está la versión publicada de `e62fb93` y a la derecha el prototipo.                                             |
| 05 · Comprador · [c3b7509](https://github.com/baronrafael/bolexa-web/commit/c3b750951e6b67514e74a626485a299a03c6fa04)    | Ficha y selección sencilla de Final de Temporada. [Comparación en móvil](vistas/final-temporada/movil.jpg) y [en escritorio](vistas/final-temporada/escritorio.jpg).                                                                                                                                                     | Una General por USD 21,60 con servicio incluido. A la izquierda la publicación de `6dab77c`, a la derecha el prototipo.                                                        |
| 06 · Comprador · [c483e29](https://github.com/baronrafael/bolexa-web/commit/c483e292a1f629ac6a7db872b1d0a90fda9006eb)    | Datos de contacto y edición de entradas en Final de Temporada. Comparativas de [móvil](vistas/checkout-contacto/movil.jpg) y [escritorio](vistas/checkout-contacto/escritorio.jpg). Editor abierto en [móvil](vistas/checkout-contacto/movil-editar.jpg) y [escritorio](vistas/checkout-contacto/escritorio-editar.jpg). | Andrea con una General de USD 21,60 en ambos lados. A la izquierda está la publicación de `f4f1268` y a la derecha el prototipo.                                               |
| 07 · Comprador · [62f2a9b](https://github.com/baronrafael/bolexa-web/commit/62f2a9b8c69c09a006a31a432e0550ae518ebb17)    | Pago móvil en [móvil](vistas/checkout-pago/movil.jpg) y [escritorio](vistas/checkout-pago/escritorio.jpg). Referencia escrita en [móvil](vistas/checkout-pago/movil-referencia.jpg) y [escritorio](vistas/checkout-pago/escritorio-referencia.jpg).                                                                      | Andrea con una General de USD 21,60. A la izquierda está la publicación de `6212cd1` y a la derecha el prototipo. Ambas usan la misma referencia ficticia cuando está escrita. |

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

### Comprobación de la vista 05

Las comparaciones a 390 × 844 y 1440 × 900 se mostraron antes de implementar. También se guardó el estado inicial sin entradas en [móvil](vistas/final-temporada/movil-inicio.jpg) y [escritorio](vistas/final-temporada/escritorio-inicio.jpg).

- La selección empieza en cero. El precio de referencia incluye el 8 % de servicio. «Agregar 1 entrada» añade una General y deja «Continuar» a la vista. El comprador puede consultar el desglose antes de avanzar, vaciar la selección, descargar la cita o abrir las indicaciones al recinto.
- Se mantiene la vista de consulta para quienes no pueden comprar. Solo se activa el nuevo diseño para compradores de Final de Temporada con una tarifa sin numeración y sin fila. Se conservan los recorridos de las demás vistas.
- Las [pruebas de regresión](../e2e/simple-admission.spec.ts) cubren la recarga, el regreso desde la compra, el teclado, la vuelta a favoritos, el cartel alternativo y los toques rápidos. El contador aplica cada cambio a la cantidad vigente y respeta las existencias. También se comprueban la venta pausada, las entradas agotadas y la recuperación tras un error.
- A 320 × 640 el desglose abierto deja visible el contador. Con el texto al 200 % la acción queda bajo la selección y el nombre del evento conserva las palabras completas. Se comprobaron Chrome y WebKit con móvil emulado, Chrome y Firefox de escritorio.
- El paquete inicial pesa 348,95 kB. La ficha transfiere 145,6 kB comprimidos de scripts y estilos con la carga inicial incluida. Los planos y el resumen de varias tarifas se cargan cuando hacen falta.
- Pasaron 299 pruebas unitarias, 144 pruebas de recorrido en Chrome y 8 adicionales de la selección sencilla en WebKit y Firefox. Los ocho casos de la ficha en móvil y escritorio se repitieron en Netlify. Las comprobaciones automáticas de accesibilidad con cero, una y dos entradas no detectaron infracciones en los dos tamaños principales.
- En seis anchos de 320 a 1440 px, la posición y el tamaño del título cambiaron menos de 1 px entre el primer renderizado y la ficha interactiva. Se hicieron dos rondas de tres cargas locales en Chrome a 390 × 844 con la fotografía real, 4 Mbps, 80 ms de latencia y CPU ralentizada cuatro veces. Las medianas del primer contenido fueron 1,36 s y 1,32 s. El elemento principal se mostró en 1,57 s y 1,52 s, con desplazamiento acumulado cero. El selector de entradas estuvo listo en 2,56 s y 2,40 s.
- Seguimiento de rendimiento compartido. Del selector de rol a la portada se midieron 415 ms y 365 ms de mediana. La primera ronda superó el objetivo de 400 ms. La segunda cumplió todos los límites. Volver a medir cuando se revise la portada. Para la revisión del personal de acceso quedan las tareas largas de la lectura de QR en la interfaz, de 50 a 125 ms en las dos rondas.
- Se verificó la versión publicada en [móvil emulado](vistas/final-temporada/movil-netlify.png) y [escritorio](vistas/final-temporada/escritorio-netlify.png). Partiendo de cero, se agregó una entrada por USD 21,60 y luego otra. Se mantuvieron las dos al recargar y al volver de la compra. El total de USD 43,20 incluía USD 3,20 de servicio. En cada sesión se aprobó el pago simulado y se abrieron las dos entradas con códigos QR distintos.
- Los datos pertenecen a la demo del navegador. La validación de existencias compartidas entre dispositivos y los pagos reales siguen pendientes del servidor.

### Comprobación de la vista 06

- El billete reúne fecha, recinto, tarifas y edición. En móvil se pulsa «Total con servicio» para abrir el desglose. En escritorio se ve junto al formulario. A 390 × 844, el teléfono queda por encima del botón de pago. En las pantallas más bajas se puede desplazar el formulario.
- Las [pruebas de contacto](../e2e/checkout-contact.spec.ts) comprueban las superposiciones de foto e iconos, la edición con teclado y la corrección de un correo inválido. Al sumar entradas se conservan el contacto y la referencia. Recargar mantiene las cantidades y recupera los datos del perfil. La selección muestra también las zonas combinadas y los números de butaca.
- Se revisaron ocho anchos de 320 a 1440 px y el texto al 200 %. En la segunda revisión visual se confirmó que al ampliar el texto los iconos ya no cubren los datos y que «Listo» cabe en portátiles de 768 px de alto. El campo de correo admite desplazamiento horizontal para revisar direcciones largas. El análisis automático de accesibilidad en los dos tamaños principales no detectó infracciones en el pedido inicial, la edición ni el pedido de dos entradas.
- Pasaron 299 pruebas unitarias, 222 recorridos de navegador en Chrome y otros 14 en WebKit móvil y Firefox de escritorio. Las nueve rutas públicas coincidieron en HTML estático y SSR, y las páginas privadas mantuvieron el HTML neutro. Las pruebas de seguridad de inicio, compra y QR pasaron en ambos tamaños.
- El paquete inicial se mantiene en 348,90 kB. La compra transfiere 137,7 kB de scripts y estilos comprimidos en la precarga y 138,8 kB con la vista abierta. La foto pesa 14 kB. En tres cargas locales a 390 × 844 con fotos reales, 4 Mbps, 80 ms de latencia y CPU ralentizada cuatro veces, las medianas fueron 1,29 s hasta el primer contenido y 2,21 s hasta el elemento principal, con desplazamiento acumulado cero. En el recorrido de Caracas Music Fest pasaron 158 ms del evento a la compra y 386 ms del pago al recibo. Las cinco transiciones cumplieron los límites.
- Pasaron las seis pruebas de la vista sobre la [compra publicada](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1). Se guardaron las capturas de Chrome en [móvil emulado de 390 × 844](vistas/checkout-contacto/movil-netlify.png) y [escritorio de 1440 × 900](vistas/checkout-contacto/escritorio-netlify.png).
- En cada sesión se corrigió el correo y se pasó de una General a dos, por USD 43,20 con USD 3,20 de servicio. El correo se mantuvo durante la edición. Las dos entradas se conservaron al recargar y al volver a la ficha. Se confirmó el pago simulado y se abrieron dos códigos QR distintos, sin errores de página. Los cobros y la emisión de entradas siguen simulados en el navegador.

### Comprobación de la vista 07

- El método se puede elegir con el teclado o al tocar cualquier parte de la opción. Una marca y el color menta distinguen la selección. En escritorio, el billete acompaña el formulario. En móvil, el total sigue junto a la acción y el desglose incluye el método elegido al empezar el pago.
- Se puede generar, escribir o borrar una referencia sin crear una orden. Cambiar de método descarta el dato anterior. Pago manual y Tarjeta permiten simular la compra sin referencia ni datos bancarios. El dominio sigue visible junto a la acción y se mantiene el enlace para denunciar páginas sospechosas.
- Las [pruebas de pago](../e2e/checkout-payment.spec.ts) cubren los seis métodos, el total, la navegación por teclado y la referencia. Se revisaron ocho anchos de 320 a 1440 px y texto al 200 %. El aviso de reserva de butacas se descarga cuando hay una reserva o una incidencia. Los filtros del catálogo se cargan en las rutas que los usan.
- Las [comprobaciones de recuperación](../e2e/checkout-recovery.spec.ts) incluyen reintentar con una referencia que ya figura en otra orden. El campo conserva el dato para revisarlo, muestra el error y permite generar otra referencia. El primer intento no crea una segunda compra.
- La revisión visual de la corrección confirmó que el campo se mantiene en su sitio al generar la referencia en 320 y 360 px. El control usa el color de selección del sistema y respeta la preferencia de movimiento reducido. El análisis automático en móvil y escritorio no detectó infracciones de accesibilidad en los seis estados comprobados.
- En la versión final pasaron 301 pruebas unitarias y 300 recorridos de navegador. Chrome ejecutó 122 en móvil emulado y 122 en escritorio. WebKit móvil y Firefox de escritorio sumaron 56 pruebas de compra y recuperación. El ensayo de cuatro pagos simultáneos en el mismo navegador conservó las tres referencias distintas y rechazó la repetida. Las nueve rutas públicas coincidieron en HTML estático y SSR. Las rutas privadas mantuvieron el HTML neutro y las pruebas de seguridad de la demo pasaron en los dos tamaños.
- El paquete inicial quedó en 348,90 kB y la precarga de la compra en 138,9 kB comprimidos, con 22 solicitudes de scripts y estilos. En tres cargas locales a 390 × 844 con las fotos reales, 4 Mbps de descarga, 80 ms de latencia y CPU ralentizada cuatro veces, el primer contenido tardó 1,22 s y el principal 2,11 s de mediana. La carga observada de scripts y estilos sumó 139,9 kB comprimidos en 23 solicitudes. La foto pesó 14 kB y el desplazamiento acumulado fue cero. En el recorrido de Caracas Music Fest, el paso del evento a la compra tardó 76 ms y el del pago al recibo 320 ms. Las cinco transiciones cumplieron los límites.
- Pasaron las 16 pruebas de pago, contacto y reutilización de referencias sobre la [versión publicada](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1). Se guardaron las capturas de Chrome de [móvil emulado a 390 × 844](vistas/checkout-pago/movil-netlify.png) y [escritorio a 1440 × 900](vistas/checkout-pago/escritorio-netlify.png), y con la referencia generada en [móvil](vistas/checkout-pago/movil-referencia-netlify.png) y [escritorio](vistas/checkout-pago/escritorio-referencia-netlify.png).
- En cada sesión se eligieron los seis métodos y se generó, borró y reemplazó una referencia. Tras confirmar el pago simulado se abrió una entrada con QR para la General de USD 21,60 con USD 1,60 de servicio. El recibo omitió la referencia. Se usaron perfiles y operaciones ficticios. La autorización de cobros y el control de duplicados entre dispositivos siguen pendientes del servidor.
- Para verificar la publicación, se reemplazó la lectura directa del almacén local de prueba por una consulta a «Mis compras». Tras volver atrás, recargar y repetir la referencia variando las mayúsculas y los espacios, se conservó un único enlace al recibo original. Solo después de confirmar con una referencia nueva aparecieron dos órdenes, cada una con su propio recibo. En una ejecución local de WebKit apareció el selector de rol al repetir la compra. No volvió a ocurrir en tres repeticiones. Se añadió una comprobación de que el recibo original esté visible antes de iniciar otra compra. Pasaron las diez repeticiones finales, dos por cada configuración de navegador, incluida la tableta.

Las dos primeras vistas preceden al registro de comparativas. Las sucesivas conservarán sus imágenes originales al publicarse una nueva versión.

## 1. Comprador

Usar una cuenta que empieza sin compras y otra con entradas. El selector adapta los accesos a la situación de cada cuenta. Para transferencias, revisar ambos lados con Andrea y Lucía.

### Compra

- [x] Ficha previa a la fila de [Caracas Music Fest](https://bolexa.netlify.app/events/caracas-music-fest/). Se verificaron precios finales, zonas, favoritos y enlace compartido en `ec7133f`.
- [x] Sala de espera, puesto y aviso de turno. Se verificaron recarga, segunda pestaña y reconexión en `ec7133f`.
- [x] **Selección por zonas** en `/events/caracas-music-fest` al aceptar el turno. Verificada en Netlify con la cuenta de comprador en móvil y escritorio en `f992dca`.
- [x] **Selección por butacas** en [Noches de Stand-Up](https://bolexa.netlify.app/events/noches-de-stand-up/). Verificada en Netlify en móvil y escritorio en `1680202`.
- [x] **Ficha y selección sencilla** de [Final de Temporada](https://bolexa.netlify.app/events/final-de-temporada/), sin plano ni fila. Verificada en Netlify en móvil y escritorio en `c3b7509`.
- [x] **Datos de contacto y edición de la selección** en [la compra de Final de Temporada](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1). Verificada en Netlify en móvil y escritorio en `c483e29`.
- [x] **Método de pago, referencia y total** en [la compra de Final de Temporada](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1). Verificado en Netlify en móvil y escritorio en `62f2a9b`.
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
