# Auditoría de experiencia de Bolexa

## Resultado

La demo permite recorrer la compra, la gestión del evento y el control de acceso en un mismo navegador. Antes de vender entradas reales hay que validar la sincronización entre equipos, los pagos y el uso de cámaras físicas. Esta revisión se centra en la interfaz con datos de demostración.

## Fricciones y cambios

| Área             | Fricción observada                                                                                  | Cambio y comprobación                                                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compra móvil     | La barra inferior mostraba «Continuar» deshabilitado antes de llegar a los tipos de entrada.        | «Elegir entradas» desplaza el foco al selector. Al añadir una entrada aparece el total. Escape cierra el desglose y devuelve el foco al importe.                                                     |
| Portadas         | Una descarga fallida dejaba imágenes rotas en el pago, la entrada QR y el panel.                    | Una portada local conserva el espacio de la imagen. Se probó bloqueando la descarga de fotos desde la portada hasta el pago.                                                                         |
| Accesibilidad    | Los nombres de los botones del carrusel y de ampliación del QR omitían parte del texto visible.     | Los nombres incluyen la fecha de la miniatura y «Ampliar QR», respectivamente.                                                                                                                       |
| Venta de eventos | La presentación explicaba detalles técnicos y obligaba a empezar por crear un evento.               | Se puede ver un ejemplo de la cartelera, crear un evento o entrar directamente al panel de ventas. Se explica el cambio de perfil y el alcance de la simulación.                                     |
| Inventario       | El formulario de edición podía quedar fuera de la vista. Al cambiar de evento se perdía la sección. | El foco llega al editor de la entrada elegida y vuelve al botón al cancelar. El selector permite comparar el inventario de varios eventos. La validación indica el mínimo de cupos según las ventas. |
| Acceso           | En móvil, la fecha y el lugar quedaban debajo de varios bloques de métricas.                        | El equipo puede verificar fecha, lugar y organizador antes de abrir el escáner. La búsqueda combina palabras, admite consultas sin tildes y permite borrar el filtro.                                |

## Cobertura

Se revisaron 26 vistas con anchos de 320, 390, 768, 1024 y 1440 píxeles. Se comprobó el ancho de página, se inspeccionaron capturas y se ejecutaron controles automáticos de accesibilidad en Chrome a 390 y 1440 píxeles.

- **Compra y cuenta** · Inicio, cartelera, evento general, evento con butacas, compra, confirmación, notificaciones, favoritos, mis entradas, detalle QR, perfil y venta de eventos.
- **Organización** · Panel, eventos, creación, detalle, edición, tipos de entrada, órdenes, asistentes y reportes.
- **Acceso** · Selección de evento, resumen, escáner, asistentes y estadísticas.

Las pruebas de navegador usan perfiles de móvil, tableta y escritorio. Los recorridos se pueden repetir con `npm run test:e2e` según las [instrucciones del proyecto](../README.md#browser-tests). Las [pruebas de experiencia](../e2e/experience.spec.ts) complementan las de [compra y acceso](../e2e/admission.spec.ts) y [concurrencia y recuperación](../e2e/checkout-stress.spec.ts).

## Antes de una prueba con público

1. Probar el QR bajo sol y poca luz con teléfonos físicos y comprobar permisos, enfoque y lectura desde una segunda pantalla.
2. Recorrer la selección de butacas, el pago y la ampliación del QR con VoiceOver en Safari y TalkBack en Android. Las comprobaciones automáticas cubren solo una parte de la accesibilidad.
3. Con el servicio de inventario compartido, repetir la venta de la última entrada y el doble ingreso desde dos dispositivos independientes. Hoy las sesiones de distintos equipos no comparten datos.
4. Observar a compradores y organizadores nuevos completar las tareas sin ayuda. Medir dónde se detienen y si entienden el precio con comisión y la diferencia entre un pago en revisión y uno aprobado.
