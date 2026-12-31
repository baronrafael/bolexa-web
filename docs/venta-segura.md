# Venta con aforo limitado

Bolexa usa compradores ficticios, almacenamiento del navegador y pagos simulados. Los controles del repositorio permiten ensayar el comportamiento que debe tener el servicio de venta. Cualquier persona puede alterar el estado de su propia demo. El renderizado público tampoco autentica a un comprador.

## Lo que se exige en la demo

- La cuenta activa debe ser la compradora al empezar una operación y al escribirla. Solo puede pagar o recuperar sus propias órdenes. El recibo conserva una referencia a las entradas transferidas y omite el QR y el contacto de quien las recibió.
- Si el evento tiene `requiresQueue`, el almacén debe tener un turno vigente para la cuenta y el evento. Se comprueba antes de bloquear butacas y al crear la orden. Ese turno queda ligado a una sola orden. La comprobación se repite al pagar y antes de aprobar una revisión. Las pruebas aportan los turnos de ejemplo. Todos los eventos de la demo siguen abiertos sin fila.
- En localidades numeradas, la selección debe coincidir exactamente con una reserva vigente de la misma cuenta y evento. Al pagar se comprueban de nuevo el plazo original, la disponibilidad, la moneda, las cantidades y las posiciones. Otra reserva con el mismo identificador de pestaña y un plazo nuevo no reabre la anterior.
- Al enviar un pago a revisión se separa la reserva de la pestaña y se mantiene su vencimiento. Solo el organizador del evento puede aceptar o rechazar. Si el plazo venció, el intento de aprobación no emite entradas. El organizador puede rechazar el caso y liberar la reserva. Un pago rechazado en la simulación permite reintentar con la reserva vigente.
- Una orden pagada devuelve el resultado previo ante reintentos. Las escrituras que emiten entradas usan la misma sección crítica de la demo. Web Locks depende del navegador y del almacenamiento compartido.

## Contrato para el servicio de venta y el BFF

El BFF obtiene la identidad de la sesión autenticada. El servicio de venta debe imponer las mismas reglas para todos sus clientes. Ningún salto interno ni llamada directa debe permitir una transición que la cuenta no esté autorizada a realizar. La plataforma debe seguir funcionando si una persona usa tecnología de asistencia o automatiza el navegador.

| Operación            | Comprobación obligatoria en servidor                                                                                                                                                                   | Respuesta ante un fallo                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Entrar a la fila     | La política del evento y la hora de apertura provienen del servidor. Reutilizar un turno activo por cuenta y evento. Limitar nuevos turnos, actividad repetida y reservas acumuladas.                  | Si un evento exige fila y el servicio de turnos falla, pausar la admisión conservando el orden.                      |
| Reservar             | Verificar sesión, turno admitido, titular, evento, vigencia, límites por comprador y aforo disponible. Reservar cupos de admisión general o las butacas concretas en una transacción.                  | Devolver conflicto por vencimiento o concurrencia sin cobrar.                                                        |
| Crear la orden       | Asociar el turno y la reserva a una sola orden con una clave de idempotencia. Calcular precios, comisiones, moneda y descuentos desde el catálogo.                                                     | Repetir la respuesta para la misma petición. Rechazar otra cesta que use la misma clave.                             |
| Pagar                | El proveedor debe confirmar el pago mediante un mensaje autenticado y deduplicado. Verificar comercio, referencia, importe, moneda y orden. Eliminar el campo de simulación `result` del DTO público.  | Un pago pendiente o dudoso no emite entradas. Registrar el caso para conciliación.                                   |
| Emitir               | Bajo bloqueo de base de datos, verificar estado de la orden, pago, derecho de compra y reserva. Actualizar inventario y crear las entradas junto con el registro de auditoría en la misma transacción. | Si llega una confirmación tarde y ya no hay reserva, bloquear la emisión, conciliar el cobro y gestionar devolución. |
| Revisar o transferir | Autorizar el recurso y la acción con la sesión actual. Limitar la revisión al organizador asignado. Invalidar el QR anterior al transferir y excluirlo del recibo.                                     | Evitar filtrar identidad, contactos y códigos de terceros.                                                           |

La base de datos necesita restricciones únicas para cada butaca activa por función, cada entrada por orden y posición, cada referencia del proveedor y cada uso del turno. La admisión general debe descontar el cupo con una condición de stock suficiente. La cola de notificaciones debe leer los cambios confirmados. Un reintento de notificación nunca debe crear una entrada adicional.

## Pruebas que faltan antes de aceptar dinero

1. Usar dos sesiones y varias instancias de servicio contra la misma base. Al competir por la última butaca o cupo, solo una orden debe recibirlo.
2. Probar turno ausente, caducado, reutilizado, para otra fecha o para otra cuenta. Repetir la batería sin interfaz, tanto al reservar como al confirmar.
3. Interrumpir la conexión después del pago y repetir la confirmación del proveedor. Exigir un solo cargo efectivo y una sola emisión. Probar también un importe distinto, reversos y confirmaciones fuera de orden.
4. Simular retrasos de la fila y de la pasarela, agotar las reservas y recuperar el servicio. Definir con operaciones el volumen de venta previsto y medir tiempos, disputas de stock y errores a ese volumen.
5. Alertar ante pagos sin emisión, entradas sin reserva válida, divergencias de inventario e intentos de saltar turnos. Poder pausar una venta sin inutilizar entradas emitidas. Guardar identificadores de correlación y motivos auditables evitando QR, datos de pago y datos de contacto en logs.
6. Tener un canal oficial y un procedimiento de soporte para quien pagó y no recibió su entrada. Investigar y reconciliar los casos con comprobantes antes de atribuir una infracción al comprador.

Referencias de diseño de OWASP sobre [autorización de transacciones](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) y [acceso a flujos sensibles de negocio](https://owasp.org/API-Security/editions/2023/en/0xa6-unrestricted-access-to-sensitive-business-flows/).
