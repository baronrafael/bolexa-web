# Pagos automáticos y compra asistida

**Estado actual.** La demo simula los pagos en el navegador. El [MCP local de Bolexa](../tools/bolexa-mcp/README.md) cotiza y enlaza con la web. Tanto la conexión bancaria como los cobros desde asistentes quedan para la fase del BFF.

## Lo que se puede comprobar sobre Cashea

[Cashea explica el flujo automático](https://www.cashea.app/releases/verificado-automatico-pagos). La persona transfiere desde su banco y confirma en Cashea. Puede evitar rellenar todos los datos en cada pago. [Su centro de ayuda](https://www.cashea.app/preguntas-frecuentes/c/verificacion-o-devolucion-de-mi-pago) explica cómo reportar un pago con datos como fecha, importe en bolívares, banco, referencia o comprobante. También advierte que los pagos de terceros pueden complicar la verificación.

Esas fuentes describen lo que ve el usuario. Dejan sin especificar el proveedor, el algoritmo de conciliación y las decisiones del servidor. Un APK por sí solo tampoco permitiría confirmar esas reglas.

[Banesco ofrece a comercios la API Confirmación de Transacción](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/). Permite consultar transferencias y pagos móviles con referencia, teléfono, banco y fecha, o por cuenta e intervalo de fechas. Es una opción a evaluar para Bolexa. No hay evidencia aquí de que sea el proveedor de Cashea. Antes de elegir, confirmar con el banco el convenio, la identificación única del movimiento, los horarios, los límites de consulta, las devoluciones y el entorno de pruebas.

## Qué conviene revisar de las dos apps

| Referencia pública                                                                                                                                                                                                                       | Aplicación en Bolexa                                                                                                                                                                           | Qué probar con una versión autorizada                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Cashea y los pagos sin verificar](https://www.cashea.app/preguntas-frecuentes/c/verificacion-o-devolucion-de-mi-pago)                                                                                                                   | Distinguir el aviso de envío, la conciliación y la ayuda. Ante un pago de terceros, conservar la orden y pedir solo datos que permitan resolver la excepción.                                  | Volver de la app bancaria, cerrar y reabrir, corregir un dato y averiguar cómo se llega a soporte sin repetir un pago. |
| [Venti y el número de orden](https://intercom.help/venti-latam/es/articles/6259878-donde-encuentro-mi-numero-de-orden) y [transferencias de entradas](https://intercom.help/venti-latam/es/articles/9821071-como-transfiero-una-entrada) | Mantener separadas la orden de compra y la entrada que se puede transferir. Adjuntar la orden al reporte del comprador.                                                                        | Distinguir dos compras del mismo evento y comprobar qué conserva cada cuenta al transferir una sola entrada.           |
| [Medios de pago en Argentina](https://intercom.help/venti-latam/es/articles/6037599-medios-de-pago) y [ayuda de Venti ante un rechazo](https://intercom.help/venti-latam/es/articles/5901886-pago-rechazado)                             | La ayuda describe pagos con tarjeta. En PagoMóvil, reservar el nuevo intento para un rechazo definitivo una vez descartada una acreditación. Con resultado incierto, consultar la misma orden. | Comparar los textos, los puntos de regreso y las acciones para un rechazo y para una operación que sigue en revisión.  |

**Material pendiente.** No se dispone de los dos APK. Cuando se aporten, registrar versión y procedencia, contrastar los textos y recursos visibles con el flujo de uso y revisar qué permisos se declaran y cuándo se piden. Usar cuentas de prueba y capturas sin datos personales. Para evaluar la verificación bancaria hay que contrastar el contrato de integración y los resultados de pruebas con el banco.

## Decisiones abiertas con Banesco

**Todavía no se ha elegido quién recibe el dinero.** Conviene pedir al banco una propuesta escrita para los dos modelos y comparar sus condiciones con un mismo evento. La [información pública de Banesco](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/) describe la consulta de movimientos. Falta confirmar si Bolexa puede consultar cuentas ajenas con autorización del titular o recaudar en nombre de terceros.

### ¿Quién cobra y responde al comprador?

| Decisión                 | Cobra el organizador                                                                                                                                    | Cobra Bolexa                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cuenta y alta            | Cada organizador da de alta su cuenta. Bolexa necesita una autorización bancaria que permita consultar sus abonos y revocarla al finalizar el convenio. | Bolexa recibe los abonos. Hace falta que el banco admita por escrito la recaudación para terceros y acordar cómo identificar a cada organizador.                        |
| Experiencia              | Mostrar quién produce el evento y los datos exactos del beneficiario antes del pago. El destinatario cambia según el evento.                            | Mostrar a Bolexa como beneficiaria e identificar al productor en el detalle. El destinatario permanece estable.                                                         |
| Comisión y conciliación  | Definir si el promotor recauda el cargo de servicio y lo liquida a Bolexa. Conciliar por cuenta y evento.                                               | Separar en el registro el importe del evento, el servicio, los ajustes y los saldos por promotor. Definir fechas de liquidación y cómo cubrir devoluciones posteriores. |
| Cancelación de un evento | Acordar que el promotor disponga del dinero y pueda devolverlo, con plazos y seguimiento desde Bolexa.                                                  | Bolexa tendría que poder devolver incluso si ya pagó al productor. Acordar fondos de reserva y recuperación del importe con el organizador.                             |
| Criterio para el piloto  | Útil si un solo organizador tiene cuenta habilitada, admite la consulta delegada y se compromete a responder por las devoluciones.                      | Útil si se busca un solo beneficiario y hay convenio, validación jurídica y contable, conciliación por promotor y una prueba de devolución completa.                    |

**Ejemplo de la demo.** La orden `order-1001` de Andrea suma USD 70,00 en entradas y USD 5,60 de servicio con la [tarifa simulada del 8 %](../src/app/data-access/pricing/checkout-pricing.ts). Si el organizador recibe los USD 75,60, tendría que liquidar USD 5,60 a Bolexa. Si Bolexa recibe el total, quedaría pendiente liquidar USD 70,00 al organizador. El ejemplo omite impuestos, comisiones bancarias y ajustes. Es una referencia para comparar propuestas. Antes de un piloto en bolívares hay que definir la fuente de la tasa, el redondeo, la vigencia del importe y el tratamiento del cargo de servicio en una devolución.

### ¿Cómo se vincula el dinero con la orden?

- **[Confirmación de Transacción](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/).** El comprador hace un PagoMóvil o una transferencia y toca «Ya pagué». El servidor busca el abono. Para el primer ensayo proponemos PagoMóvil en bolívares con un solo evento. Se puede simular el recorrido hoy. Antes de emitir hay que probar que dos pagos iguales se puedan distinguir, incluso si llegan juntos.
- **[Cobro C2P](https://www.banesco.com/empresas/banca-digital-empresas/pagomovil-empresas/).** El comercio solicita el cobro desde su web y el comprador lo autoriza. Banesco describe un botón web, condiciones y una solicitud que se entrega al ejecutivo. Pedir una demostración del proceso para web, identificación de orden, confirmación desde el servidor, bancos admitidos, costos, tiempos y manejo de duplicados. Sería preferible para preventas si el banco demuestra que puede asociar la orden de forma inequívoca y sostener el volumen. Mantener las claves bancarias fuera de la demo y del asistente.

### Qué hay que validar antes de elegir

1. Obtener para **cada combinación** los requisitos del titular, permisos, comisiones completas, límites por operación y por minuto, tiempos de acreditación, horarios, canal de incidencias, entorno de pruebas y proceso de certificación. La cifra publicada de 25.000 resultados por grupo describe el tamaño de una consulta. Sigue por confirmar la capacidad durante una preventa.
2. Probar una venta, dos órdenes del mismo importe, un pago duplicado, uno tardío y la cancelación completa de un evento después de liquidar. Para cada caso, identificar quién responde al comprador, cuánto devuelve y qué evidencia usan las partes para cerrar la incidencia.
3. Durante un cierre de Confirmación de Transacción, pausar ese método antes de pedirle al comprador que transfiera. Si ya envió dinero, conservar la orden en revisión, ofrecer «Ver estado» y volver a consultar al reanudarse el servicio. No extender el horario publicado para esta consulta a C2P sin confirmación del banco.
4. Comparar el costo por orden, el tiempo hasta la confirmación, la proporción de pagos que exigen intervención, el alta de cada promotor y el plazo real para devolver dinero. Mantener ambos modelos abiertos hasta tener evidencia y responsables asignados.

## Cómo iniciar la integración con Banesco

El servicio a solicitar para transferencias y PagoMóvil ya enviados es **Confirmación de Transacción**. La [página de Banesco](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/) anuncia consultas sin costo ni comisiones, entre las 2:00 a. m. y las 11:55 p. m., con hasta 30 días de histórico. Esas condiciones corresponden a la consulta. Para aceptar tarjetas existe [Comercio Electrónico](https://www.banesco.com/empresas/soluciones-digitales/banesco-comercio-electronico/) con su propia afiliación.

Al revisar la información para la vista 10, el [portal enlazado por Banesco](https://d2gjkgcbo22iq7.cloudfront.net/) mostraba mantenimiento. La ficha pública no confirma qué cuenta exige el banco para este caso, si admite recaudar para varios promotores ni qué pasos técnicos requiere el alta. Falta validarlo con el banco.

1. **Definir quién recibe los pagos.** Si cobra Bolexa, confirmar que el banco acepta esa operación con varios organizadores y cómo se liquidan y devuelven los fondos. Si cobra cada organizador, identificar las cuentas autorizadas y los permisos que se requieren para consultar cada una. No mezclar movimientos de dos organizadores.
2. **Pedir el alta al ejecutivo de empresas o vía [contacto oficial](https://www.banesco.com/atencion-al-cliente/contactanos/).** Solicitar los requisitos, contrato y costos completos, documentación, acceso de pruebas, autenticación y pasos de certificación para producción. El formulario de contacto inicia una consulta y no acredita el alta.
3. **Confirmar qué identifica un pago.** Pedir ejemplos de respuestas para PagoMóvil y transferencias, estados definitivos, identificador único por movimiento, datos del emisor disponibles, demora de acreditación, notificaciones y límites por minuto. Preguntar si se puede asociar el ID de la orden antes de pagar. Si solo se dispone de consultas, agruparlas por cuenta y ventana de tiempo según los límites del banco.
4. **Probar en el servidor.** Usar el entorno del banco cuando esté habilitado. En una venta con dos órdenes del mismo importe, una sola acreditación debe cubrir solamente una orden. Si faltan datos para identificarla, ofrecer ayuda y pedir los datos mínimos de la operación. En la franja de cierre conviene avisar antes de transferir y ofrecer otro método. Si el cliente ya pagó, conservar la orden pendiente y volver a consultar en la siguiente ventana.
5. **Habilitar un piloto controlado.** Pasar la revisión del banco y probar con un evento de aforo pequeño, conciliación diaria y soporte para pagos tardíos antes de activar una venta masiva.

### Consulta sugerida para el banco

> Somos Bolexa, una plataforma de entradas para eventos en Venezuela. Queremos comparar Confirmación de Transacción con cobros C2P en la web. ¿Se admite que cada organizador reciba los pagos y autorice a Bolexa a verificar los abonos de sus eventos? ¿Se permite que Bolexa recaude y luego liquide a cada organizador? ¿Qué convenios y costos tendría cada modelo?
>
> Nos gustaría probar cómo vincular de forma única una operación bancaria con una orden, confirmar su estado desde el servidor, resolver pagos tardíos y devolver dinero si se cancela el evento. ¿Podrían facilitarnos los requisitos de alta y certificación, el entorno de pruebas, los límites de operación durante preventas y los plazos y reportes de liquidación?

## Propuesta para Bolexa

1. **Preparar la orden.** El servidor autentica al comprador y comprueba turno, límites, zona y reserva. Para butacas numeradas valida titular y vencimiento de cada asiento. Guarda la cotización con importe, moneda, tasa y vigencia cuando sea necesario convertir a bolívares. La aplicación muestra el total exacto antes de pagar.
2. **Confirmar el envío.** «Ya pagué» solicita una consulta. Si el proveedor admite una referencia de cobro única, asociarla a la orden antes de transferir. Pedir datos adicionales solo si hacen falta para identificar el movimiento. Evitar que una consulta repetida inicie otro pago.
3. **Conciliar.** Desde el servidor se consulta el banco o se valida una notificación autenticada del proveedor. Verificar destino, estado, importe, moneda y correspondencia inequívoca con la orden. Un importe repetido, una captura, una referencia escrita o volver a la web después de pagar no bastan para emitir. Mantener los secretos del banco fuera de la aplicación y del asistente.
4. **Emitir una vez.** Registrar de forma atómica el movimiento único del proveedor, la orden pagada, el consumo de inventario y las entradas. Ante reintentos, devolver el mismo resultado. Una orden pagada o un movimiento ya aplicado no vuelve a acreditar entradas. Conservar una auditoría sin credenciales. Seguir las [recomendaciones de OWASP para la confirmación de pagos](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Payment_Gateway_Integration_Cheat_Sheet.html).
5. **Resolver la incertidumbre.** Si el banco tarda o hay varias coincidencias, conservar el estado pendiente o en revisión. Explicar cómo consultar de nuevo sin pagar dos veces. Sin emisión no se presenta un QR. Si llega el dinero y la reserva venció, conciliar el pago tardío y derivar a resolución o devolución. Nunca reasignar una butaca ya vendida.

## Hasta dónde podría comprar un asistente

Un MCP podría solicitar una compra al mismo servidor que usa la web. Para el primer flujo con dinero real mantendría la autorización del pago en Bolexa o el banco. La [especificación de herramientas de MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) recomienda confirmación humana. En Bolexa esa confirmación debe quedar ligada al usuario, la orden, las localidades, la cantidad, el importe, la moneda y la vigencia. Si cambia algo, se vuelve a pedir.

El asistente tendría permisos mínimos y temporales. Antes de reservar o cobrar, el servidor volvería a verificar usuario, turno, límites e inventario. El chat podría consultar el resultado con autorización, sin recibir claves bancarias ni QR. Las [reglas de venta](venta-segura.md) deben aplicarse aunque el cliente nunca abra la interfaz.

### Pruebas pendientes antes de operar con dinero

- Dos pagos del mismo importe, pago por un tercero, referencia repetida y movimiento aplicado a otra orden.
- Respuesta tardía o perdida, avisos duplicados o fuera de orden, proveedor no disponible y pago recibido al caducar una reserva.
- Dos compradores para la última plaza, cambio de precio, turno vencido y compra asistida repetida después de una desconexión.
- Revisión y devolución con historial, sin cobro duplicado, sobreventa ni emisión indebida.
