# Pagos automáticos y compra asistida

**Estado actual.** La demo simula los pagos en el navegador. El [MCP local de Bolexa](../tools/bolexa-mcp/README.md) cotiza y enlaza con la web. Tanto la conexión bancaria como los cobros desde asistentes quedan para la fase del BFF.

## Lo que se puede comprobar sobre Cashea

[Cashea explica el flujo automático](https://www.cashea.app/releases/verificado-automatico-pagos). La persona transfiere desde su banco y confirma en Cashea. Puede evitar rellenar todos los datos en cada pago. [Su centro de ayuda](https://www.cashea.app/preguntas-frecuentes/c/verificacion-o-devolucion-de-mi-pago) explica cómo reportar un pago con datos como fecha, importe en bolívares, banco, referencia o comprobante. También advierte que los pagos de terceros pueden complicar la verificación.

Esas fuentes describen lo que ve el usuario. Dejan sin especificar el proveedor, el algoritmo de conciliación y las decisiones del servidor. Un APK por sí solo tampoco permitiría confirmar esas reglas.

[Banesco ofrece a comercios la API Confirmación de Transacción](https://www.banesco.com/empresas/soluciones-digitales/apis-banesco/). Permite consultar transferencias y pagos móviles con referencia, teléfono, banco y fecha, o por cuenta e intervalo de fechas. Es una opción a evaluar para Bolexa. No hay evidencia aquí de que sea el proveedor de Cashea. Antes de elegir, confirmar con el banco el convenio, la identificación única del movimiento, los horarios, los límites de consulta, las devoluciones y el entorno de pruebas.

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
