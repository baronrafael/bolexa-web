# Portada y catálogo de eventos

## Portada

La portada presenta el evento destacado como una entrada con foto, fecha y título sobre la imagen. El precio con servicio y el acceso al evento quedan separados por una línea perforada. En móvil se muestran hasta dos alternativas en paralelo bajo el destacado. Si falta espacio al ampliar el texto, se apilan. Al elegir una alternativa, el título del destacado recibe el foco. En escritorio también hay flechas y un indicador de posición. El carrusel permanece quieto hasta que la persona lo activa.

La búsqueda y la ciudad comparten una barra sobre los destacados. A partir de 768 px aparece el botón «Buscar». La sección «Encuentra tu plan» reúne las colecciones y ordena los más vendidos. Las preferencias de ciudad e intereses ajustan los destacados y las recomendaciones. «Próximos eventos» permite filtrar por categoría. La publicación para organizadores se ofrece en `/sell`.

## Búsqueda

El buscador admite palabras en cualquier orden e ignora tildes y mayúsculas. Combina nombre, descripción, categoría, recinto, ciudad y organizador. Con dos caracteres ofrece hasta cuatro sugerencias con miniaturas, fecha y lugar. Las flechas recorren la lista, Escape la cierra y Enter abre la sugerencia seleccionada.

La portada sustituye los destacados por hasta seis resultados al buscar o filtrar. Sin una sugerencia seleccionada, Enter abre el catálogo con esos criterios. En el catálogo, Enter cierra las sugerencias y lleva el foco al recuento. Si los filtros ocultan todas las coincidencias, «Buscar sin filtros» conserva el texto, el orden y la vista. Cuando el texto no tiene coincidencias, «Editar búsqueda» devuelve el foco al campo.

## Explorar

La ruta `/events` muestra los filtros directamente desde 768 px. En pantallas más pequeñas, «Filtros» muestra cuántos están activos y permite desplegarlos. El botón «Ver eventos» indica la cantidad resultante y lleva el foco al recuento. Cada filtro activo se puede quitar por separado. Los márgenes laterales de Inicio y Explorar son de 16 px en móvil, 20 px desde 375 px y 24 px desde 430 px hasta la tableta.

El filtro de disponibilidad exige al menos una tarifa activa con cupo. El presupuesto en USD y la opción de butacas numeradas deben coincidir en una misma tarifa con servicio incluido. El precio y los cupos de cada resultado corresponden a las tarifas que cumplen los criterios. Se puede ordenar por fecha o por nombre.

Hasta 639 px se abre la lista. Desde 640 px se abre la cuadrícula. Una elección explícita se guarda en la URL mediante `view=list` o `view=grid`, junto con los filtros y el orden. Las tarjetas y las sugerencias llevan esos datos al detalle para restaurarlos con «Volver a eventos». «Limpiar filtros» restablece la búsqueda, los criterios y el orden, y conserva la vista elegida.

## Tarjetas

Las dos vistas reutilizan `app-event-card`. La lista compacta usa una miniatura, fecha y hora, título, recinto, ciudad, precio y disponibilidad. El aviso de servicio incluido aparece junto al recuento. En pantallas anchas, los precios se alinean a la derecha.

En cuadrícula, las tarjetas usan una portada 16:9 con el día y el mes sobre un fondo claro opaco. La categoría y la hora local preceden al título. Un separador discontinuo distingue el precio mínimo y los cupos de la información del recinto. Hay una columna en móvil, dos desde 40 rem y tres desde 64 rem. La cantidad de columnas se ajusta al ampliar el texto.

En ambas vistas se distingue una venta pausada con cupos restantes de una venta agotada. Las fotos se cargan al acercarse a la zona visible. Si falla una imagen, se mantiene el espacio con el símbolo de Bolexa.

Usa `app-loading-state` en modo tarjetas durante la carga, `app-empty-state` sin coincidencias y `app-error-state` con reintento si falla el catálogo.
