# Correcciones de la auditoría visual de Bolexa

Los doce hallazgos de la [auditoría original](auditoria-consistencia-visual.md) tienen cambios en el frontend y verificaciones locales. El informe original conserva la valoración de aquel momento. Esta revisión registra las pruebas del cambio sin asignar una nueva nota de diseño.

## Qué cambió

| Hallazgo                    | Resultado comprobado                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01 · Recuperación           | El HTML de arranque muestra un aviso incluso si el módulo principal no se descarga. El reintento conserva la dirección completa con parámetros y fragmento. En una navegación interna también se puede cerrar el aviso y seguir en la vista anterior. Se bloquearon siete descargas en sesiones distintas, se restauró la red y se comprobó el destino sin escrituras en la base de la demo. |
| 02 · Revisión de pagos      | El diálogo se abre con los datos de la orden ya renderizados. A 320 px y texto al 200 %, el foco inicial pasa del botón oculto a un título visible. Tab llega primero a Volver y Escape devuelve el foco a Aprobar pago o Rechazar.                                                                                                                                                          |
| 03 · Validación de entradas | Nombre, precio, cupos y butacas por fila tienen avisos asociados con `aria-describedby`. El editor y el repositorio usan las mismas reglas. A 390 px el aviso de precio comienza 56 px después del inicio del campo, frente a los 1.409 px originales. Se probaron precios negativos, tres decimales, cupos ya ocupados, nombres duplicados y aforo.                                         |
| 04 · Distribución adaptable | Se corrigieron 13 consultas de contenedor en cinco hojas de estilos. A 1.440 px, el inventario y los gráficos vuelven a tener dos columnas. El editor conserva los accesos en dos columnas al ampliar el texto en móvil y la vista previa deja de necesitar desplazamiento interno.                                                                                                          |
| 05 · Categorías             | El foco desplaza la tira en horizontal cuando falta espacio para el botón y el contorno. A 390 px, Conferencia pasa de terminar en x = 497 a terminar en x = 384. Se recorrió la fila en ambos sentidos sin cambiar la posición vertical de la página.                                                                                                                                       |
| 06 · Orden de zonas         | En un espacio reducido, el nombre ocupa la primera línea junto al número. Las dos flechas pasan debajo. General y General central se leen por palabras con el texto al 200 %. Al cambiar de posición, el foco sigue a la zona.                                                                                                                                                               |
| 07 · Errores de lectura     | El componente compartido ofrece Reintentar como primera acción y una salida secundaria según el destino. En Confirmación se aclara que se vuelve a consultar la orden. La prueba de Compra verifica que el reintento no invoque ni la creación de una orden ni el pago.                                                                                                                      |
| 08 · Arranque               | Inicio conserva su cartel y Explorar su distribución de catálogo. Perfil, Mis entradas y Compra empiezan con una cabecera y reservas de espacio acordes con su contenido. Se detuvo la descarga inicial en ocho destinos a 390 y 1.440 px.                                                                                                                                                   |
| 09 · Estructura             | Los estados que sustituyen toda la página usan un título principal. Los de una sección mantienen un título de segundo nivel. Se distinguieron las regiones de navegación y vista previa en Crear y Editar.                                                                                                                                                                                   |
| 10 · Superficies táctiles   | Butacas, Perfil, Quitar y los controles de cabecera alcanzan 44 × 44 px como mínimo en las medidas revisadas. Las filas de butacas que no caben se desplazan horizontalmente y mantienen visible su letra. Se comprobó la selección individual.                                                                                                                                              |
| 11 · Confirmaciones         | Pago y publicación comparten borde, fondo, radio, espaciado y orden de acciones. A 390 px ambos diálogos miden 352 px de ancho. El QR y la transferencia mantienen su tratamiento específico.                                                                                                                                                                                                |
| 12 · Márgenes               | La cabecera pública aplica una única regla móvil. En Vende tu evento y Acceso denegado la marca comienza a 16, 20 y 24 px del borde para anchos de 320, 390 y 430 px.                                                                                                                                                                                                                        |

## Cobertura y límites

- La matriz cubrió 51 vistas en ocho tamaños y tres configuraciones adicionales con texto al 200 %. En las 561 mediciones se encontró un título principal por vista y no se detectó desbordamiento horizontal de página.
- Se revisaron 20 estados interactivos en seis configuraciones, para un total de 120. En las 142 ejecuciones de axe sobre vistas y estados a 390 y 1.440 px no se registraron infracciones. Se volvieron a comprobar por separado once errores de lectura simulados y sus reintentos.
- Se registraron 1.861 posiciones de foco en 84 recorridos. También se probaron los diálogos, la navegación inversa, los gestos de la tira de categorías y la descarga de las imágenes visibles.
- Las pruebas usan datos de la demo, Chrome y Edge con pantallas emuladas. No cubren dispositivos físicos, Safari, Firefox, lectores de pantalla ni pagos reales. Los resultados de axe se limitan a sus reglas automáticas.

## Pruebas y rendimiento

Pasaron 237 pruebas unitarias, 225 pruebas de navegador en Chrome y una selección de 54 en Edge. La tanda de Edge incluyó la comprobación ampliada del arranque de cuenta y compra. Después de completar las salidas secundarias se volvió a probar en Chrome la recuperación de once fallos de lectura. La compilación mantiene el aviso de CommonJS para `jsqr` en el lector de QR.

Cada fila muestra la mediana de tres cargas locales con fotos del catálogo, a 390 × 844 px, 4 Mbps de descarga, 80 ms de latencia y una CPU cuatro veces más lenta. LCP mide cuándo se dibuja el elemento principal. Los tiempos son de laboratorio y pueden variar en otros equipos y redes.

| Vista      | Primera pintura (ms) | LCP (ms) | Desplazamiento | JS y CSS (kB gzip) |
| ---------- | -------------------: | -------: | -------------: | -----------------: |
| Portada    |                 1328 |     1604 |              0 |                139 |
| Explorar   |                 1268 |     1416 |              0 |              138,5 |
| Evento     |                 1288 |     2112 |              0 |              145,5 |
| Compra     |                 1204 |     1900 |              0 |              140,9 |
| Ventas     |                 1256 |     1856 |              0 |              136,9 |
| Resumen    |                 1244 |     1908 |              0 |              135,6 |
| Editor     |                 1248 |     1908 |              0 |              150,3 |
| Entradas   |                 1252 |     1860 |              0 |              138,5 |
| Órdenes    |                 1236 |     1928 |              0 |              143,9 |
| Asistentes |                 1232 |     1864 |              0 |              140,2 |
| Reportes   |                 1260 |     1836 |              0 |              135,4 |
| Acceso     |                 1252 |     1784 |              0 |              129,2 |
| Escáner    |                 1272 |     2036 |              0 |              134,6 |

Las trece páginas cumplieron los límites existentes. En esta ejecución, la transición de Portada a Evento tardó 104 ms y la de Evento a Compra 64 ms. Ninguna de las tres lecturas de QR registró tareas de 50 ms o más en el hilo de la interfaz. Compra usa 140,9 de los 141 kB permitidos, por lo que hay poco margen para agregar dependencias iniciales.

## Cómo repetir las comprobaciones

- `npm run test -- --watch=false` ejecuta las pruebas unitarias de campos, recuperación y operaciones.
- `npm run test:e2e -- e2e/visual-consistency.spec.ts e2e/rendering.spec.ts e2e/organizer-workflow.spec.ts --workers=3` comprueba los flujos de esta revisión. Se puede elegir un navegador instalado con la variable `BROWSER_CHANNEL`.
- `npm run build` valida también el peso de los archivos por página. Después, `node scripts/performance.mjs --real-images --operations --check` mide 13 vistas, dos transiciones y la lectura del QR. Incluye las [pruebas de descarga fallida](../scripts/route-recovery.mjs) contra los archivos generados.
