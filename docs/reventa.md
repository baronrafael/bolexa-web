# Reventa de entradas en la demo

La demo funciona entre perfiles del mismo navegador. No cobra al comprador, no guarda fondos y no paga al vendedor. Una invitación es gratuita y no incluye un pago.

## Precio de reventa pendiente

- [ ] Decidir quién fija el precio antes de definir el contrato de reventa del BFF y antes de habilitar cobros. El precio unitario de la orden, sin cargos originales, sigue fijo solo para probar la interfaz. El vendedor aún no puede editarlo.

Las plataformas aplican reglas distintas según el mercado y el evento.

| Referencia                                                                                                                                | Margen del vendedor                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Ticketmaster en EE. UU.](https://help.ticketmaster.com/hc/en-us/articles/9663528775313-How-are-ticket-prices-and-fees-determined)        | En la reventa habitual el vendedor puede pedir más o menos que el valor nominal. En Face Value Exchange el sistema fija lo pagado originalmente, incluidos impuestos y cargos.                                                      |
| [Ticketmaster España](https://help.ticketmaster.es/hc/es/articles/8066691410193-Quiero-vender-mis-entradas-Qu%C3%A9-precio-debo-ponerles) | El vendedor elige el precio con un máximo del 20 % sobre el original.                                                                                                                                                               |
| [TicketSwap](https://help.ticketswap.com/en/articles/5123890-pricing-rules-a-quick-overview)                                              | Aplica límites según el mercado. Cuando hay varias fases puede tomar como referencia la última. Las [comisiones](https://help.ticketswap.com/en/articles/5123757-how-much-does-using-ticketswap-cost) afectan al neto del vendedor. |
| [DICE](https://dicefm.zendesk.com/hc/en-gb/articles/4409669479953-Add-your-tickets-to-the-wait-list)                                      | En eventos con lista de espera habilitada, la entrada se ofrece por su valor original y se reembolsa si se vende.                                                                                                                   |
| [Venti Argentina, apartado 7.2](https://legals.venti.live/documentacion/terminosycondiciones)                                             | Exige autorización previa por escrito de Venti o del organizador para revender.                                                                                                                                                     |
| [Ticketmundo Venezuela](https://ve.ticketmundo.com/terms-of-use/)                                                                         | Sus condiciones prohíben la reventa.                                                                                                                                                                                                |

Son reglas de cada servicio. Para Venezuela hay que validar por separado la normativa aplicable y los acuerdos con los organizadores.

Al retomar la decisión, comparar reventa deshabilitada, precio fijo y precio elegido por el vendedor con o sin tope. Definir si la política varía por evento, qué importe sirve de referencia ante descuentos o fases de venta, cómo se tratan cargos e impuestos y cuánto paga el comprador y recibe el vendedor. Documentar las reglas elegidas y probar los límites antes de activar un modelo.

## Probar una venta

1. Con Andrea, abre **Mis entradas** y elige una entrada General del Caracas Music Fest. Pulsa **Revender entrada**. También puedes ir a **Ver reventa → Vender** y elegir una entrada del evento. Si tienes dos entradas generales, comprueba el número antes de publicar. El precio de prueba es USD 35,00, sin los cargos de la compra original.
2. Pulsa **Publicar entrada**. La entrada sigue a nombre de Andrea y queda en reventa. Su QR anterior deja de funcionar. No se puede invitar a otra persona ni registrar el ingreso.
3. Cambia al perfil de Lucía. Abre **Mis entradas → Ver reventa** o sigue el enlace de reventa en la ficha del evento. En **Comprar**, pulsa **Revisar oferta**. Las publicaciones propias solo se gestionan desde **Vender**. El anuncio muestra la fecha, el lugar, la zona, la butaca si corresponde y el precio. No publica el QR ni los datos de contacto.
4. Prueba **Simular pago rechazado**. Andrea conserva la entrada y la publicación sigue abierta. Con **Simular compra**, la entrada pasa a Lucía con un QR nuevo. Cada perfil recibe un aviso. La orden inicial permanece en la cuenta original. El aforo y los ingresos del organizador no cambian.
5. Recarga el recibo y abre **Notificaciones → Ver recibo** desde cada perfil. Comprueba el mismo importe y la misma fecha. La vista del vendedor incluye el historial de titularidad. La del comprador permite abrir la entrada mientras siga en su cuenta. Las operaciones de versiones anteriores sin identificador de publicación conservan su aviso original.
6. Vuelve al enlace de la oferta. Ya no admite compras. En control de acceso, el código anterior no sirve. El de Lucía permite un solo ingreso.

Para probar la retirada, publica otra entrada y abre **Gestionar reventa → Retirar publicación**. El titular obtiene un QR nuevo. Al comenzar el evento, la publicación desaparece de **Comprar** y queda marcada como cerrada en **Vender** hasta que el vendedor la retire. El ingreso sigue sujeto al estado de la entrada y al horario del evento. Cada publicación tiene un identificador distinto. Una oferta anterior no permite comprar una entrada publicada de nuevo.

## Probar el centro de seguridad

1. Desde **Perfil → Centro de seguridad → Denunciar página**, pega `https://bolexa.netlify.app.ejemplo.test/venta?codigo=prueba`. Compara el dominio completo con `bolexa.netlify.app`. La demo no visita la dirección ni la convierte en enlace. Solo conserva el dominio, el medio elegido y el tipo de exposición. Una coincidencia de dominio no acredita un mensaje.
2. Guarda el caso, inicia la revisión, agrega una nota ficticia y registra cómo lo resolviste. Puedes reabrirlo. El seguimiento es personal y local. No se envían denuncias ni se realizan investigaciones o devoluciones. Si hubo un pago o se expuso una contraseña real, consulta [qué hacer ante una estafa según la FTC](https://consumidor.ftc.gov/articulos/que-hacer-si-lo-estafaron).
3. Desde una entrada, informa un problema de QR. Inicia la revisión y genera un código nuevo. Solo el titular actual puede hacerlo y la entrada debe estar pagada, vigente, sin usar, sin invitación y fuera de reventa. El código anterior deja de servir en el simulador.
4. Revisa **Historial de titularidad** después de una transferencia aceptada o una reventa completada. Compara los perfiles. Los importes solo aparecen para quienes participaron en la venta. No se reconstruyen cambios anteriores a la incorporación del historial.

Los casos y las notas se guardan en el almacenamiento de la demo. Cualquier persona que pueda cambiar de perfil en este navegador podría leerlos. Utiliza únicamente información ficticia.

## Límites de la simulación

El repositorio vuelve a comprobar titular, oferta, importe, moneda, orden pagada, vigencia, invitaciones y estado de uso al confirmar. La venta se cierra al comenzar el evento. Si no se vende, el titular debe retirar la publicación para recuperar el acceso mientras la entrada siga vigente.

Las operaciones de reventa, compra e ingreso usan el mismo bloqueo del navegador cuando admite Web Locks. Los datos de prueba en `localStorage` se pueden modificar y los perfiles se pueden cambiar libremente. No hay autenticación real ni coordinación entre equipos. La rotación del QR invalida el anterior en esta demo. Una copia del código vigente podría usarse primero.

## Antes de aceptar dinero real

- Autorizar cada operación en el servidor. Validar las reglas del organizador, la titularidad y el derecho a revender. Reservar una sola vez por entrada y resolver allí la concurrencia entre venta, retirada, transferencia, devolución e ingreso.
- [Verificar los pagos con el proveedor](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Payment_Gateway_Integration_Cheat_Sheet.html) antes de cambiar la titularidad. Conciliar identificador de operación, importe, moneda y estado. Procesar reintentos una sola vez y resolver pagos confirmados cuando la oferta ya no está disponible.
- Confirmar la nueva titularidad y revocar el código anterior en la misma transacción. Validar el ingreso en línea contra el registro central. Probar con dos equipos y con cortes de red.
- Acordar con la pasarela los requisitos del vendedor, la disponibilidad del dinero, los plazos de liquidación y la resolución de disputas, cancelaciones y contracargos. Mostrar las condiciones y el importe neto antes de publicar.
- Definir y difundir el dominio oficial por canales independientes antes del lanzamiento. Preparar un canal de reporte y un procedimiento para denunciar copias al alojamiento y al registrador. Un clon puede reproducir cualquier distintivo de la interfaz.

Para la demo, escribe `bolexa.netlify.app` directamente. [La FTC recomienda usar una dirección conocida](https://consumer.ftc.gov/consumer-alerts/2025/04/protect-yourself-phishing-scams) al verificar un mensaje inesperado. No envíes pagos, códigos ni capturas. Comprueba la titularidad desde **Mis entradas**.
