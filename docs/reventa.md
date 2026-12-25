# Reventa de entradas en la demo

La demo funciona entre perfiles del mismo navegador. No cobra al comprador, no guarda fondos y no paga al vendedor. Una invitación es gratuita y no incluye un pago.

## Probar una venta

1. Con Andrea, abre **Mis entradas** y elige una entrada General del Caracas Music Fest. Pulsa **Revender entrada**. El precio de prueba es USD 35,00, sin los cargos de la compra original.
2. Pulsa **Publicar entrada**. La entrada sigue a nombre de Andrea y queda en reventa. Su QR anterior deja de funcionar. No se puede invitar a otra persona ni registrar el ingreso.
3. Cambia al perfil de Lucía. Abre **Mis entradas → Ver reventa** o sigue el enlace de reventa en la ficha del evento. Revisa la oferta. El anuncio muestra la fecha, el lugar, la zona, la butaca si corresponde y el precio. No publica el QR ni los datos de contacto.
4. Prueba **Simular pago rechazado**. Andrea conserva la entrada y la publicación sigue abierta. Con **Simular compra**, la entrada pasa a Lucía con un QR nuevo. Cada perfil recibe un aviso. La orden inicial permanece en la cuenta original. El aforo y los ingresos del organizador no cambian.
5. Vuelve al enlace de la oferta. Ya no admite compras. En control de acceso, el código anterior no sirve. El de Lucía permite un solo ingreso.

Para probar la retirada, publica otra entrada y abre **Gestionar reventa → Retirar publicación**. El titular obtiene un QR nuevo. Cada publicación tiene un identificador distinto. Una oferta anterior no permite comprar una entrada publicada de nuevo.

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
