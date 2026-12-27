# Ventas y control de acceso

## Organizador

El resumen abre con el historial completo. El selector de 7 o 30 días usa la fecha de creación de las órdenes pagadas. Conserva el período en la URL y al abrir las órdenes de cada evento. Agrupa los importes por moneda. Los ingresos excluyen el cargo por servicio y las órdenes recientes muestran el importe que pagó el comprador.

Los pagos por revisar quedan visibles con cualquier período. La agenda muestra las ventas y la ocupación acumuladas. En móvil, ordena primero las ventas, después los próximos eventos y al final las órdenes recientes. En escritorio, coloca la agenda a la derecha y alinea el filtro con los importes que controla.

Usa `EventSummary` para compartir la portada, la fecha, el título y el lugar en los listados. Reserva el espacio de cada imagen. En los listados, activa `deferCover` para descargar solo las fotos cercanas a la pantalla y mantener disponibles todos los títulos. Mantén las acciones de gestión visibles y separadas del enlace al resumen del evento.

## Gestión de un evento

El selector de evento conserva la sección actual. En móvil, el menú «Secciones» reúne los seis destinos. En escritorio, la navegación está siempre a mano. Si hay datos sin guardar, permite cancelar el cambio de evento y conserva la selección original.

En el editor móvil, mantén visibles los accesos a datos, horario, entradas y vista previa mientras haya espacio. Comprueba el total de cupos frente al aforo del lugar y muestra el precio base junto al importe con servicio. Diferencia los cupos ocupados de las entradas asociadas a órdenes pagadas.

En órdenes y asistentes, usa `OrganizerListTools` para compartir la búsqueda, los filtros, el recuento y la descarga. Los enlaces entre una orden y sus entradas usan el identificador exacto. La búsqueda escrita admite coincidencias parciales. El CSV contiene los resultados visibles y omite los códigos de acceso. En reportes, aplica las fechas de creación de la orden en horario venezolano e incluye ambos días.

## Personal de acceso

`ScanEventHeading` identifica el evento por fecha, nombre, lugar y hora. `AdmissionProgress` muestra los ingresos registrados, el total, los pendientes y el porcentaje. Si el total es cero, muestra un mensaje en lugar de la barra.

| Resultado                            | Acción del operador                                                                          |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| Falta confirmar                      | Comprueba el titular y la entrada. Confirma para registrar el ingreso o descarta la lectura. |
| Ingreso registrado                   | Permite el paso. Inicia otra lectura con la cámara o introduce un código.                    |
| Ya usado                             | Revisa la hora de ingreso previo. No se puede volver a confirmar.                            |
| Inválido, cancelado o de otro evento | Revisa el motivo y busca al asistente si necesitas más información.                          |

`ScanResultPanel` usa título, icono y color para comunicar el resultado. Mantén la lectura actual separada del historial. Al terminar una lectura, detén la cámara. Si se deniega el permiso, conserva el acceso a la imagen, el código manual y la búsqueda.

La lista admite búsquedas por código y muestra el identificador de entrada. Evita exponer los códigos QR en los resultados. Al pulsar Intro con una coincidencia, valida la entrada y espera la confirmación del operador.

## Comprobaciones

- Usa `npm run perf -- --operations --real-images --check` para medir la carga inicial de ventas, edición, inventario, órdenes, asistentes, reportes, selección de evento y escáner con las fotos de la demo.
- Revisa los flujos en 320, 390, 768 y 1440 píxeles. Con texto ampliado al 200 %, deja que la navegación y los controles ocupen varias filas.
- Comprueba el foco al pasar de la validación al siguiente código y de la selección a la búsqueda.
- En la demo, abre dos pestañas del mismo navegador. Valida la misma entrada en ambas y confirma en una. La otra debe mostrar «Ya usado» y retirar la confirmación. Los dispositivos independientes necesitarán una fuente de datos compartida y una operación de ingreso atómica en el servidor.
- Las pruebas de navegador se encuentran en [operaciones](../../../e2e/operations.spec.ts), [gestión de eventos](../../../e2e/organizer-workflow.spec.ts) y [admisión](../../../e2e/admission.spec.ts).
