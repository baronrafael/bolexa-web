# Portada y catálogo de eventos

La portada presenta el evento destacado como una entrada con foto, fecha y título sobre la imagen. El precio con servicio y el acceso al evento quedan separados por una línea perforada. En móvil se muestran hasta dos alternativas en paralelo bajo el destacado. Si falta espacio al ampliar el texto, se apilan. Las preferencias de ciudad e intereses ajustan el orden. Al elegir una alternativa, el destacado recibe el foco. En escritorio también hay flechas y un indicador de posición. El carrusel permanece quieto hasta que la persona lo activa.

La búsqueda, la ciudad y las categorías sustituyen los destacados por hasta seis resultados. Enter abre el catálogo con esos criterios. Las tarjetas llevan los filtros al detalle para restaurarlos con «Volver a eventos». La publicación para organizadores se ofrece en `/sell`.

## Catálogo

La ruta `/events` utiliza el título de página y el buscador compartido. Desde 768 px muestra los filtros directamente. En móviles, el botón Filtros muestra cuántos están activos y permite desplegarlos. El filtro de disponibilidad incluye eventos con al menos un tipo de entrada activo y con cupo. Se puede ordenar por fecha o por nombre. El presupuesto en USD y la opción de butacas numeradas deben coincidir en una misma tarifa con servicio incluido. La URL guarda los filtros y el orden. Limpiar filtros restablece todos los criterios.

El buscador admite palabras en cualquier orden e ignora tildes y mayúsculas. Combina nombre, descripción, categoría, recinto, ciudad y organizador.

Las tarjetas usan una portada 16:9 con el día y el mes sobre un fondo claro opaco. La categoría y la hora local preceden al título. Un separador discontinuo distingue el precio mínimo y los cupos disponibles de la información del recinto. Una venta pausada con cupos restantes se distingue de una venta agotada. Si falla la imagen se mantiene el espacio con el símbolo de Bolexa. La cuadrícula usa una columna en móvil, dos desde 640 px y tres desde 1024 px.

Usa `app-loading-state` en modo tarjetas durante la carga, `app-empty-state` sin coincidencias y `app-error-state` con reintento si falla el catálogo.
