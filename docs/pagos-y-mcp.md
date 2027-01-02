# Pagos automáticos y compra asistida

**Estado actual.** La demo simula los pagos en el navegador. El [MCP local de Bolexa](../tools/bolexa-mcp/README.md) cotiza y enlaza con la web. Tanto la conexión bancaria como los cobros desde asistentes quedan para la fase del BFF.

## Lo que se puede comprobar sobre Cashea

[Cashea explica el flujo automático](https://www.cashea.app/releases/verificado-automatico-pagos). La persona transfiere desde su banco y confirma en Cashea. Puede evitar rellenar todos los datos en cada pago. [Su centro de ayuda](https://www.cashea.app/preguntas-frecuentes/c/verificacion-o-devolucion-de-mi-pago) explica cómo reportar un pago con datos como fecha, importe en bolívares, banco, referencia o comprobante. También advierte que los pagos de terceros pueden complicar la verificación.

Esas fuentes describen lo que ve el usuario. Dejan sin especificar el proveedor, el algoritmo de conciliación y las decisiones del servidor. Un APK por sí solo tampoco permitiría confirmar esas reglas.

[Banesco ofrece a comercios la API Confirmación de Transacción](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/). Permite consultar transferencias y pagos móviles con referencia, teléfono, banco y fecha, o por cuenta e intervalo de fechas. Es una opción a evaluar para Bolexa. No hay evidencia aquí de que sea el proveedor de Cashea. Antes de elegir, confirmar con el banco el convenio, la identificación única del movimiento, los horarios, los límites de consulta, las devoluciones y el entorno de pruebas.

## Cómo iniciar la integración con Banesco

El servicio a solicitar para transferencias y PagoMóvil ya enviados es **Confirmación de Transacción**. La [página de Banesco](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/) anuncia consultas sin costo ni comisiones, entre las 2:00 a. m. y las 11:55 p. m., con hasta 30 días de histórico. Esas condiciones corresponden a la consulta. Para aceptar tarjetas existe [Comercio Electrónico](https://www.banesco.com/empresas/soluciones-digitales/banesco-comercio-electronico/) con su propia afiliación.

Al revisar la información para la vista 10, el [portal enlazado por Banesco](https://d2gjkgcbo22iq7.cloudfront.net/) mostraba mantenimiento. La ficha pública no confirma qué cuenta exige el banco para este caso, si admite recaudar para varios promotores ni qué pasos técnicos requiere el alta. Falta validarlo con el banco.

1. **Definir quién recibe los pagos.** Si cobra Bolexa, confirmar que el banco acepta esa operación con varios organizadores y cómo se liquidan y devuelven los fondos. Si cobra cada organizador, identificar las cuentas autorizadas y los permisos que se requieren para consultar cada una. No mezclar movimientos de dos organizadores.
2. **Pedir el alta al ejecutivo de empresas o vía [contacto oficial](https://www.banesco.com/atencion-al-cliente/contactanos/).** Solicitar los requisitos, contrato y costos completos, documentación, acceso de pruebas, autenticación y pasos de certificación para producción. El formulario de contacto inicia una consulta y no acredita el alta.
3. **Confirmar qué identifica un pago.** Pedir ejemplos de respuestas para PagoMóvil y transferencias, estados definitivos, identificador único por movimiento, datos del emisor disponibles, demora de acreditación, notificaciones y límites por minuto. Preguntar si se puede asociar el ID de la orden antes de pagar. Si solo se dispone de consultas, agruparlas por cuenta y ventana de tiempo según los límites del banco.
4. **Probar en el servidor.** Usar el entorno del banco cuando esté habilitado. En una venta con dos órdenes del mismo importe, una sola acreditación debe cubrir solamente una orden. Si faltan datos para identificarla, ofrecer ayuda y pedir los datos mínimos de la operación. En la franja de cierre conviene avisar antes de transferir y ofrecer otro método. Si el cliente ya pagó, conservar la orden pendiente y volver a consultar en la siguiente ventana.
5. **Habilitar un piloto controlado.** Pasar la revisión del banco y probar con un evento de aforo pequeño, conciliación diaria y soporte para pagos tardíos antes de activar una venta masiva.

### Consulta sugerida para el banco

> Somos Bolexa, una plataforma de entradas para eventos en Venezuela. Queremos verificar en el servidor los pagos móviles y las transferencias que recibe el comercio desde otros bancos. ¿Podrían indicarnos los requisitos de afiliación a Confirmación de Transacción, el tipo de cuenta admitido y las condiciones para trabajar con varios organizadores? Nos interesa conocer el entorno de pruebas, los datos disponibles para vincular un abono a una orden, la capacidad de consulta en preventas y el proceso de certificación.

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
