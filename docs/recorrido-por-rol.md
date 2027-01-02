# Bolexa · Revisión del frontend por rol y vista

**Siguiente vista · Comprador · 12 · [Historial](https://bolexa.netlify.app/my-tickets?vista=historial).** Revisar la entrada usada de Andrea y el estado vacío de Lucía. Comprobar la fecha, el acceso al detalle y la vuelta sin ofrecer un QR de ingreso. Mostrar las cuatro comparativas con Netlify a la izquierda y la propuesta a la derecha antes de implementar.

| Rol                | Verificadas en Netlify | Abiertas |  Total |
| ------------------ | ---------------------: | -------: | -----: |
| Comprador          |                     11 |       24 |     35 |
| Visitante          |                      0 |        5 |      5 |
| Organizador        |                      0 |       12 |     12 |
| Personal de acceso |                      0 |        7 |      7 |
| **Total**          |                 **11** |   **48** | **59** |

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
| 08 · Comprador · [e8b6d99](https://github.com/baronrafael/bolexa-web/commit/e8b6d994c1ba655286cd3014b83243d38f69647b)    | Estados de pago, consulta y recuperación. [Seis comparativas por dispositivo](#comprobación-de-la-vista-08).                                                                                                                                                                                                             | Pendiente e interrupción con datos locales. Revisión, vuelta atrás y rechazo con la demo publicada.                                                                            |
| 09 · Comprador · [f76f04e](https://github.com/baronrafael/bolexa-web/commit/f76f04e85db0cd4de25bd181ab0745cdd5f07db4)    | Confirmación de compra y descarga del recibo. [Cuatro comparativas](#comprobación-de-la-vista-09).                                                                                                                                                                                                                       | Una entrada o varias, acceso por titular, descarga y enlace público.                                                                                                           |
| 10 · Comprador · [d0a4975](https://github.com/baronrafael/bolexa-web/commit/d0a4975d1a41b6d4957436f4a20cc0f5ea834e37)    | Entradas activas y estado vacío. [Cuatro comparativas](#comprobación-de-la-vista-10).                                                                                                                                                                                                                                    | Andrea con dos pases para el mismo evento y Lucía sin entradas.                                                                                                                |
| 11 · Comprador · [2c0847a](https://github.com/baronrafael/bolexa-web/commit/2c0847a77130ed69a3fb4320cd62ccd8d9cf220c)    | Compras y consulta de recibos. [Cuatro comparativas](#comprobación-de-la-vista-11).                                                                                                                                                                                                                                      | Andrea con dos órdenes de Caracas Music Fest y Lucía sin compras. Prueba adicional con un pago en revisión.                                                                    |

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

### Comprobación de la vista 08

Andrea eligió una General de Final de Temporada por USD 21,60 con Pago móvil. Cada par conserva los datos de la misma sesión. A la izquierda está la versión anterior, con el código de `62f2a9b`. A la derecha está el prototipo que se mostró antes de integrar la vista. El pago pendiente y la compra interrumpida se reprodujeron en local con órdenes ficticias, ya que el flujo normal de la demo resuelve el pago en una sola operación.

| Estado                                        | Origen de la vista anterior | 390 × 844                                          | 1440 × 900                                                   |
| --------------------------------------------- | --------------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Pendiente de confirmación                     | Local                       | [Móvil](vistas/estado-pago/movil-pendiente.jpg)    | [Escritorio](vistas/estado-pago/escritorio-pendiente.jpg)    |
| Revisión manual                               | Netlify                     | [Móvil](vistas/estado-pago/movil-revision.jpg)     | [Escritorio](vistas/estado-pago/escritorio-revision.jpg)     |
| Rechazo al pagar                              | Netlify                     | [Móvil](vistas/estado-pago/movil-rechazo.jpg)      | [Escritorio](vistas/estado-pago/escritorio-rechazo.jpg)      |
| Rechazo desde Mis compras                     | Netlify                     | [Móvil](vistas/estado-pago/movil-fallido.jpg)      | [Escritorio](vistas/estado-pago/escritorio-fallido.jpg)      |
| Vuelta atrás después de enviar a revisión     | Netlify                     | [Móvil](vistas/estado-pago/movil-volver.jpg)       | [Escritorio](vistas/estado-pago/escritorio-volver.jpg)       |
| Intento interrumpido sin método ni referencia | Local                       | [Móvil](vistas/estado-pago/movil-interrumpido.jpg) | [Escritorio](vistas/estado-pago/escritorio-interrumpido.jpg) |

- «Actualizar estado» vuelve a consultar la misma orden sin enviar el pago. Anuncia la última consulta, conserva el desglose abierto y mantiene el foco. La revisión manual no amplía la reserva de butacas. Si la reserva vence y la verificación sigue abierta, se pide al comprador que no repita el pago.
- Un pago pendiente con referencia impide reutilizarla para el mismo evento y método. Solo los intentos interrumpidos sin pago y sin turno de fila pueden cancelarse desde este resultado. El estado de revisión y el pendiente no muestran un QR.
- El rechazo permite corregir los datos en el formulario. Al cambiar la referencia o el método, desaparece el aviso. En la prueba de reintento, la orden aprobada emitió una sola entrada. El rechazo siguió disponible por separado en el historial.
- Las [pruebas de los estados](../e2e/payment-status.spec.ts) comprueban la vuelta atrás, la recarga, el desglose, la repetición de consultas, los métodos sin referencia y el reintento. En 320 × 700 se verifica que la referencia quede por encima de la barra de pago. La [prueba del repositorio](../src/app/data-access/repositories/checkout-repository.spec.ts) cubre la referencia pendiente.
- Las pruebas usan datos ficticios en perfiles aislados. La conciliación de pagos y la prevención de duplicados entre dispositivos siguen pendientes del servidor.
- Se comprobó la pantalla en ocho anchos de 320 a 1440 px y con el texto al 200 %. En 360 × 740, 390 × 844, 1024 × 768 y 1440 × 900, el título y «Actualizar estado» se ven desde el inicio y el botón responde al primer intento. Las diez comprobaciones automáticas con axe no detectaron infracciones en las pantallas analizadas. El anuncio del resultado permanece al aprobar o cancelar una orden desde otra pestaña.
- Las capturas finales con datos de prueba muestran el pago pendiente en [móvil](vistas/estado-pago/movil-pendiente-local.png) y [escritorio](vistas/estado-pago/escritorio-pendiente-local.png), y la compra interrumpida en [móvil](vistas/estado-pago/movil-interrumpido-local.png) y [escritorio](vistas/estado-pago/escritorio-interrumpido-local.png).
- Pasaron las 303 pruebas unitarias. Las nueve páginas públicas coincidieron en HTML estático y SSR, y las privadas conservaron el HTML neutro. Las pruebas de seguridad de la demo pasaron en móvil y escritorio.
- En local pasaron 187 recorridos de navegador. Chrome cubrió 77 en móvil emulado y 77 en escritorio. Se repitieron 11 pruebas de pago, teclado y recuperación en cada una de las otras tres configuraciones, WebKit móvil, Firefox de escritorio y tableta. En Firefox se recargó la página desde el navegador tras volver atrás para conservar la entrada del historial.
- El paquete inicial quedó en 348,94 kB y la precarga de la compra en 138,7 kB comprimidos en 21 solicitudes de scripts y estilos. Con fotos reales a 390 × 844, 4 Mbps, latencia de 80 ms y CPU ralentizada cuatro veces, las medianas de tres cargas de la compra fueron 1,20 s para el primer contenido y 1,97 s para el principal. El desplazamiento acumulado fue cero. En el recorrido de Caracas Music Fest se midieron 74 ms del evento a la compra y 321 ms del pago al recibo. Las cinco transiciones cumplieron los límites. Pasaron los 11 escenarios de recuperación de rutas y los controles de precarga normal, con ahorro de datos y con 2G.
- Pasaron 32 recorridos sobre la [compra en Netlify](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1) en Chrome con móvil emulado y escritorio. Se probaron los seis métodos, la corrección y la reutilización de referencias, las consultas repetidas, la vuelta atrás, la recarga y la aprobación o cancelación desde otra pestaña. Los archivos de inicio, estilos y portada de Final de Temporada coincidieron con la compilación local.

| Capturas en Netlify              | 390 × 844                                              | 1440 × 900                                                       |
| -------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------- |
| Pago en revisión                 | [Móvil](vistas/estado-pago/movil-revision-netlify.png) | [Escritorio](vistas/estado-pago/escritorio-revision-netlify.png) |
| Regreso a la orden               | [Móvil](vistas/estado-pago/movil-volver-netlify.png)   | [Escritorio](vistas/estado-pago/escritorio-volver-netlify.png)   |
| Rechazo en el formulario         | [Móvil](vistas/estado-pago/movil-rechazo-netlify.png)  | [Escritorio](vistas/estado-pago/escritorio-rechazo-netlify.png)  |
| Intento rechazado en Mis compras | [Móvil](vistas/estado-pago/movil-fallido-netlify.png)  | [Escritorio](vistas/estado-pago/escritorio-fallido-netlify.png)  |

Las dos primeras vistas preceden al registro de comparativas. Las sucesivas conservarán sus imágenes originales al publicarse una nueva versión.

### Comprobación de la vista 09

Andrea compró General para [Final de Temporada](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=1) mediante Pago móvil. Cada comparativa conserva el evento, la orden y los importes de la misma sesión. A la izquierda está el sitio publicado en `4b9b78b` y a la derecha la propuesta presentada antes de implementarla.

| Compra aprobada           | 390 × 844                            | 1440 × 900                                     |
| ------------------------- | ------------------------------------ | ---------------------------------------------- |
| Una General · USD 21,60   | [Móvil](vistas/recibo/movil-una.jpg) | [Escritorio](vistas/recibo/escritorio-una.jpg) |
| Dos Generales · USD 43,20 | [Móvil](vistas/recibo/movil-dos.jpg) | [Escritorio](vistas/recibo/escritorio-dos.jpg) |

[Ticketmaster](https://help.ticketmaster.com/hc/en-us/articles/9786597785617-How-do-I-use-Mobile-Entry-tickets) permite abrir las entradas desde el móvil y mantiene el [recibo en el detalle de la orden](https://help.ticketmaster.com/hc/en-us/articles/9757577622417-How-do-I-find-my-receipt-or-order-confirmation-number). [Venti](https://intercom.help/venti-latam/es/articles/8460611-donde-puedo-ver-mis-entradas) ofrece «Mis Tickets» y habilita el QR horas antes del evento. En Bolexa mantenemos la disponibilidad de la demo y damos prioridad al acceso individual a cada entrada.

- El título de éxito requiere que estén emitidas todas las entradas, sigan siendo válidas y pertenezcan al comprador. La pantalla indica el estado del acceso sin conexión. Una entrada transferida deja de ofrecer el QR al antiguo titular.
- El recibo separa el precio del servicio y conserva los importes históricos de la orden. Al pedir el PDF se carga el generador en un proceso de trabajo del navegador. El documento omite los QR, la referencia de pago y los datos de contacto. Si la descarga falla se puede reintentar desde la misma orden.
- «Compartir evento» usa la ficha pública. Si el navegador no ofrece el menú de compartir, se puede copiar el enlace. Si también deniega el portapapeles, muestra la dirección para copiarla a mano. Las [pruebas de la vista](../e2e/receipt.spec.ts) cubren estos casos, la cancelación del menú y la descarga de una compra individual y otra de dos entradas.
- Se revisaron 18 capturas entre 320 y 1440 px, con ampliación de texto al 200 %. El título y la primera acción de QR quedaron visibles y operativos en cinco tamaños, incluido 320 × 680. Cuatro análisis automáticos de accesibilidad sin infracciones detectadas.
- En local pasaron 310 pruebas unitarias, 176 pruebas de navegador en móvil y escritorio, 42 adicionales en tableta, WebKit móvil y Firefox de escritorio y seis del [MCP local](../tools/bolexa-mcp/README.md). También se comprobó la navegación sin conexión, el HTML de nueve rutas públicas y las políticas de carga de recursos.
- El paquete inicial mide 348,94 kB. El generador de PDF de 521,64 kB solo se solicita al descargar. Con fotos reales, a 4 Mbps, 80 ms de latencia y CPU ×4, las medianas de tres cargas de la compra fueron 336 ms hasta el primer contenido y 1308 ms hasta el contenido principal, sin desplazamiento visual. El navegador solicitó 139,9 kB de JS y CSS comprimidos en 22 peticiones. La transición de pago a recibo tardó 400 ms en la prueba local. Se recuperaron las rutas en 11 escenarios.
- [Pagos automáticos y compra asistida](pagos-y-mcp.md) recoge lo publicado por Cashea y los controles pendientes del servidor. El MCP consulta datos ficticios y prepara un enlace de compra.
- En Netlify se verificó la entrega [f76f04e](https://github.com/baronrafael/bolexa-web/commit/f76f04e85db0cd4de25bd181ab0745cdd5f07db4). Se compararon los archivos de aplicación, estilos, foto y generador del recibo con la compilación local. Pasaron 44 pruebas en Chrome con perfiles de móvil y escritorio. Las pruebas de recuperación simulan la cancelación del menú de compartir, la denegación del portapapeles y un error al cargar el generador de PDF. Las compras son ficticias.
- Cada captura publicada corresponde a una compra de prueba nueva. El [recibo de dos entradas](vistas/recibo/ejemplo-dos.pdf) corresponde a la compra del móvil.

| Resultado en Netlify | 390 × 844                                    | 1440 × 900                                             |
| -------------------- | -------------------------------------------- | ------------------------------------------------------ |
| Una General          | [Móvil](vistas/recibo/movil-una-netlify.png) | [Escritorio](vistas/recibo/escritorio-una-netlify.png) |
| Dos Generales        | [Móvil](vistas/recibo/movil-dos-netlify.png) | [Escritorio](vistas/recibo/escritorio-dos-netlify.png) |

### Comprobación de la vista 10

En una sesión nueva de la demo, Andrea tiene dos entradas General para Caracas Music Fest y Lucía todavía no tiene ninguna. Cada par muestra la vista publicada en `8eb8049` a la izquierda y la propuesta presentada antes de implementarla a la derecha. Se conservaron las cuentas, la fecha, la hora, los estados y el tamaño de la pantalla.

| Cuenta               | 390 × 844                                 | 1440 × 900                                          |
| -------------------- | ----------------------------------------- | --------------------------------------------------- |
| Andrea · Dos activas | [Móvil](vistas/entradas/movil-andrea.jpg) | [Escritorio](vistas/entradas/escritorio-andrea.jpg) |
| Lucía · Sin entradas | [Móvil](vistas/entradas/movil-lucia.jpg)  | [Escritorio](vistas/entradas/escritorio-lucia.jpg)  |

[Ticketmaster](https://help.ticketmaster.com/hc/en-us/articles/9787464969873-Where-can-I-view-my-ticket-purchases) abre los pases desde el evento. [Venti](https://intercom.help/venti-latam/es/articles/9821071-como-transfiero-una-entrada) permite elegir el evento y luego el pase que se quiere transferir. Bolexa conserva una agrupación por evento. Con dos entradas visibles, Andrea puede elegir el QR correcto en un toque sin pasar por otro selector.

- Una sola portada agrupa la fecha, lugar y dirección. Cada pase conserva su titular, ordinal, estado y butaca si corresponde. «Ver QR» solo aparece para entradas válidas. El mapa y el calendario permanecen al pie de cada evento con conexión. El acceso sin conexión, el historial de titularidad y la reventa aparecen al lado en escritorio y debajo en móvil.
- Lucía puede explorar eventos y sabe dónde aceptar una invitación. Se ocultan los contadores vacíos. Con una invitación pendiente se prioriza la decisión. Sin red se indica que debe reconectarse para comprobar si recibió entradas.
- Las [pruebas de navegador](../e2e/my-tickets.spec.ts) comprueban los dos códigos en orden inverso, la vuelta a la lista, el cambio de cuenta, la pérdida de señal, la salida al catálogo y un cartel que tarda en cargar y falla. El [componente](../src/app/features/consumer/my-tickets/my-tickets.spec.ts) incluye pruebas de carga, error, recuperación y ausencia de portada.
- En local se aprobaron 313 pruebas unitarias y 224 de navegador. Las de la cartera y el visor cubrieron Chrome en móvil, tableta y escritorio, WebKit móvil y Firefox de escritorio. Se revisaron 18 capturas de ambas cuentas, entre 320 y 1440 px y con el texto al 200 %. Los títulos y las acciones principales pasaron las diez comprobaciones de visibilidad e interacción. Los cuatro análisis automáticos de accesibilidad no detectaron infracciones.
- Se comprobó la apertura sin red, la transferencia y el estado de una entrada usada, la política de recursos y el HTML inicial de las nueve rutas públicas. El paquete inicial se mantuvo en 348,94 kB. Las pruebas de rendimiento con imágenes reales y los once escenarios de recuperación de rutas pasaron.
- En la medición local de «Mis entradas» con 4 Mbps, 80 ms de latencia, CPU ×4 y las fotos originales, la mediana de tres cargas dio 1,47 s hasta el primer botón de QR de Andrea y 1,35 s hasta «Explorar eventos» de Lucía. El contenido principal se pintó a los 1,56 s y 1,36 s respectivamente, con desplazamientos de 0,004 y 0. El cartel de Andrea transfirió 20,1 kB.
- En la comprobación general del lector del personal de acceso se observaron dos tareas largas de 77 y 73 ms durante la ejecución concurrente de pruebas. En cinco lecturas aisladas ninguna llegó a 50 ms. Repetir esta medición al revisar el lector en dispositivos físicos.
- Netlify sirvió el mismo JavaScript principal, CSS, cartel de Caracas Music Fest y módulo de «Mis entradas» que en la compilación local [d0a4975](https://github.com/baronrafael/bolexa-web/commit/d0a4975d1a41b6d4957436f4a20cc0f5ea834e37). Pasaron 34 pruebas con perfiles de Chrome para móvil y escritorio. Las cuatro capturas son idénticas a las de la versión integrada en local. Se usaron cuentas ficticias en sesiones de prueba. Para el fallo del cartel y la pérdida de red se simuló la incidencia en el navegador.

| Resultado en Netlify | 390 × 844                                         | 1440 × 900                                                  |
| -------------------- | ------------------------------------------------- | ----------------------------------------------------------- |
| Andrea · Dos activas | [Móvil](vistas/entradas/movil-andrea-netlify.png) | [Escritorio](vistas/entradas/escritorio-andrea-netlify.png) |
| Lucía · Sin entradas | [Móvil](vistas/entradas/movil-lucia-netlify.png)  | [Escritorio](vistas/entradas/escritorio-lucia-netlify.png)  |

### Comprobación de la vista 11

Cada par muestra la pestaña [Compras](https://bolexa.netlify.app/my-tickets?vista=compras) publicada en `327c268` a la izquierda y la propuesta presentada antes de implementarla a la derecha. Se usaron los mismos datos y tamaños. Andrea pagó dos veces por el mismo evento en días distintos. Lucía no tenía órdenes al entrar.

| Cuenta               | 390 × 844                                | 1440 × 900                                         |
| -------------------- | ---------------------------------------- | -------------------------------------------------- |
| Andrea · Dos compras | [Móvil](vistas/compras/movil-andrea.jpg) | [Escritorio](vistas/compras/escritorio-andrea.jpg) |
| Lucía · Sin compras  | [Móvil](vistas/compras/movil-lucia.jpg)  | [Escritorio](vistas/compras/escritorio-lucia.jpg)  |

[Venti](https://intercom.help/venti-latam/es/articles/6259878-donde-encuentro-mi-numero-de-orden) usa el número de orden para soporte. [Ticketmaster](https://help.ticketmaster.com/hc/en-us/articles/9757577622417-How-do-I-find-my-receipt-or-order-confirmation-number) reúne el número y el recibo en la cuenta web. [Cashea](https://www.cashea.app/releases/verificado-automatico-pagos) distingue avisar de un pago y verificarlo. Son referencias de sus páginas públicas. Queda pendiente revisar los recursos de interfaz y permisos declarados de los APK autorizados de Cashea y Venti cuando estén disponibles.

- Bolexa mantiene las compras de más reciente a más antigua. Cada tarjeta muestra la fecha de compra, cantidad de entradas, método, total, estado y número de orden. La lista recibe solo los datos que muestra y los identificadores de navegación. La referencia bancaria y los datos de contacto quedan fuera de esa consulta.
- «Ver recibo» abre el detalle pagado con la descarga del PDF. El formulario de incidencias recibe la orden elegida. «Ver estado» permite comprobar un pago pendiente o en revisión. Cuando la reserva caduca con el pago en revisión, la tarjeta muestra ambas condiciones. Las demás órdenes ofrecen «Ver detalle». El comprador vuelve a la misma pestaña desde el detalle.
- Lucía puede explorar el catálogo o ir a «Activas» si recibió una transferencia. El recibo se queda en la cuenta que pagó. Los [modelos de cobro con Banesco](pagos-y-mcp.md#decisiones-abiertas-con-banesco) quedan abiertos. Los pagos siguen siendo simulados.
- Las [pruebas de Compras](../e2e/purchases.spec.ts) abren las dos órdenes con teclado, cotejan los totales y la ayuda, vuelven a la lista, cambian de cuenta y comprueban el acceso con la foto bloqueada y el texto al 200 % en 320 px. Las [pruebas de pago](../e2e/payment-status.spec.ts) comprueban el regreso a un pago sin confirmar. Las [pruebas del componente](../src/app/features/consumer/my-tickets/my-tickets.spec.ts) incluyen carga, fallo, reintento, privacidad y una reserva vencida.
- Se revisaron ambas cuentas de 320 a 1440 px, con ampliación al 200 %, una revisión manual simulada y [el foco de teclado](vistas/compras/movil-foco.png). El título y la acción principal pasaron las diez verificaciones de visibilidad e interacción. Los cuatro análisis automáticos de accesibilidad de las vistas iniciales no encontraron infracciones.
- El paquete inicial ocupa 348,99 kB. Pasaron los controles de rendimiento con fotos reales y los once escenarios de recuperación de rutas. Se comprobaron las nueve rutas públicas, la navegación sin conexión hasta el QR, la política de recursos y las consultas del asistente local.
- Pasaron 316 pruebas unitarias y 245 casos distintos de navegador contando una vez cada prueba por perfil. La selección de Compras, biblioteca y estados de pago se ejecutó en Chrome móvil, tableta y escritorio, WebKit móvil y Firefox de escritorio. Los tamaños y condiciones de red son emulados.
- Con fotos reales, 4 Mbps, 80 ms de latencia y CPU ralentizada cuatro veces, la mediana de tres aperturas locales en móvil fue de 1,46 s hasta la primera orden de Andrea y 1,38 s hasta «Explorar eventos» de Lucía. El contenido principal se pintó a los 1,45 s y 1,40 s, respectivamente. El desplazamiento acumulado fue cero en ambas. Las dos órdenes de Andrea descargaron una única miniatura de 2,3 kB.
- Netlify sirvió los mismos archivos principales de JavaScript y CSS, el mismo cartel de Caracas Music Fest y el mismo módulo de Compras que en la compilación local [2c0847a](https://github.com/baronrafael/bolexa-web/commit/2c0847a77130ed69a3fb4320cd62ccd8d9cf220c). Las capturas iniciales de ambas cuentas en móvil y escritorio coinciden píxel por píxel con la versión local. Pasaron 40 pruebas con perfiles de Chrome para móvil y escritorio. Se usaron sesiones de prueba y cuentas ficticias. La pérdida de señal y el error del cartel se simularon en el navegador. La prueba adicional de revisión manual se hizo después de comprobar la cuenta vacía de Lucía. Las horas y los números de esas órdenes varían entre sesiones.

| Resultado en Netlify              | 390 × 844                                          | 1440 × 900                                                   |
| --------------------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Andrea · Dos compras              | [Móvil](vistas/compras/movil-andrea-netlify.png)   | [Escritorio](vistas/compras/escritorio-andrea-netlify.png)   |
| Lucía · Sin compras               | [Móvil](vistas/compras/movil-lucia-netlify.png)    | [Escritorio](vistas/compras/escritorio-lucia-netlify.png)    |
| Lucía · Pago simulado en revisión | [Móvil](vistas/compras/movil-revision-netlify.png) | [Escritorio](vistas/compras/escritorio-revision-netlify.png) |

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
- [x] **Resultado pendiente, en revisión o rechazado y recuperación de la compra**. Revisión, rechazo y vuelta atrás verificados en Netlify en móvil y escritorio en `e8b6d99`. Pago pendiente y compra interrumpida reproducidos con datos de prueba locales.
- [x] **Confirmación y recibo** en `/checkout/:eventId/confirmation/:orderId`. PDF y QR verificados en Netlify en móvil y escritorio en `f76f04e`.

**Prueba de selección por zonas.** Entrar en la fila y aceptar el turno. Sumar dos General y comprobar que el total es USD 75,60. Consultar VIP y verificar que sigue habiendo dos General. Añadir una VIP y comprobar que el total pasa a USD 156,60. Continuar, volver y confirmar que se conservan las cantidades, los precios con servicio y el plazo original. Repetir con teclado y pantalla táctil.

### Entradas y transferencias

- [x] **Entradas activas y estado vacío** en [Mis entradas](https://bolexa.netlify.app/my-tickets). Verificados en Netlify con Andrea y Lucía en móvil y escritorio en `d0a4975`.
- [x] **Compras** en [Mis entradas](https://bolexa.netlify.app/my-tickets?vista=compras). Verificadas en Netlify con Andrea y Lucía en móvil y escritorio en `2c0847a`.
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
