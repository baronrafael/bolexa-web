# Portada y catálogo de eventos

En la portada se destacan los tres próximos eventos por fecha. El carrusel cambia solo al usar sus controles. En escritorio, las miniaturas permiten elegir un destacado por su fecha. En móvil se conservan las flechas y el indicador de posición. La búsqueda, la ciudad y las categorías filtran la vista previa de hasta seis tarjetas. Enter abre el catálogo con esos criterios. Las tarjetas llevan los filtros al detalle para restaurarlos con «Volver a eventos». La publicación para organizadores se ofrece en `/sell`.

## Catálogo

La ruta `/events` utiliza el título de página y el buscador compartido. Desde 768 px muestra los tres filtros en una fila. En móviles, el botón Filtros muestra cuántos están activos y permite desplegarlos. El filtro de disponibilidad incluye eventos con al menos un tipo de entrada activo y con cupo. Se puede ordenar por fecha o por nombre. La URL guarda búsqueda, categoría, ciudad, fecha, disponibilidad y orden. Limpiar filtros restablece todos los criterios.

El buscador admite palabras en cualquier orden e ignora tildes y mayúsculas. Combina nombre, descripción, categoría, recinto, ciudad y organizador.

Las tarjetas usan una portada 16:9 con el día y el mes sobre un fondo claro opaco. La categoría y la hora local preceden al título. Un separador discontinuo distingue el precio mínimo y los cupos disponibles de la información del recinto. Una venta pausada con cupos restantes se distingue de una venta agotada. Si falla la imagen se mantiene el espacio con el símbolo de Bolexa. La cuadrícula usa una columna en móvil, dos desde 640 px y tres desde 1024 px.

Usa `app-loading-state` en modo tarjetas durante la carga, `app-empty-state` sin coincidencias y `app-error-state` con reintento si falla el catálogo.
