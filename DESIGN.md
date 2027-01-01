---
name: 'Bolexa'
description: 'La cartelera, el precio y la entrada en un mismo recorrido.'
colors:
  primary: '#51edba'
  primary-hover: '#84f5cf'
  link: '#7eeecb'
  secondary: '#b9acff'
  secondary-content: '#140925'
  base-100: '#071619'
  base-200: '#0e2024'
  base-300: '#162c31'
  neutral: '#20383d'
  base-content: '#f8fafc'
  subtle: '#cddfde'
  muted: '#a7bdbe'
  line: '#284147'
  line-strong: '#39555b'
  control: '#69898e'
  control-hover: '#92b3b6'
  focus: '#ffdb88'
  info: '#6fc5ff'
  success: '#a1e47b'
  success-content: '#04130a'
  warning: '#ffbd61'
  error: '#ff8895'
  error-content: '#21070e'
typography:
  display:
    fontFamily: "Anton, Impact, 'Arial Narrow', Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: 'clamp(2.55rem, 12.4vw, 5.7rem)'
    fontWeight: 400
    lineHeight: 1.03
    letterSpacing: '0.005em'
  headline:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(2rem, 1.45rem + 2.3vw, 3.25rem)'
    fontWeight: 740
    lineHeight: 1.12
    letterSpacing: '-0.035em'
  title:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(1.35rem, 1.15rem + 0.55vw, 1.6rem)'
    fontWeight: 680
    lineHeight: 1.25
    letterSpacing: '-0.028em'
  body:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 600
    lineHeight: 1.4
  button:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 640
    lineHeight: 1.35
    letterSpacing: '0em'
  button-primary:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: '0em'
  ticket-title:
    fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 660
    lineHeight: 1.3
rounded:
  field: '0.75rem'
  box: '1rem'
  selector: '999rem'
  date: '0.45rem'
spacing:
  xs: '0.25rem'
  sm: '0.5rem'
  md: '0.75rem'
  lg: '1rem'
  xl: '1.25rem'
  2xl: '1.5rem'
  3xl: '2rem'
  panel: 'clamp(1rem, 2vw, 1.5rem)'
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.base-100}'
    typography: '{typography.button-primary}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  button-primary-hover:
    backgroundColor: '{colors.primary-hover}'
  button-secondary:
    backgroundColor: '{colors.secondary}'
    textColor: '{colors.secondary-content}'
    typography: '{typography.button}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  button-success:
    backgroundColor: '{colors.success}'
    textColor: '{colors.success-content}'
    typography: '{typography.button}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  button-error:
    backgroundColor: '{colors.error}'
    textColor: '{colors.error-content}'
    typography: '{typography.button}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  button-outline:
    backgroundColor: 'transparent'
    textColor: '{colors.base-content}'
    typography: '{typography.button}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  button-outline-hover:
    backgroundColor: '{colors.base-300}'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.base-content}'
    typography: '{typography.button}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  button-ghost-hover:
    backgroundColor: '{colors.base-300}'
  button-disabled:
    backgroundColor: '{colors.neutral}'
    textColor: '{colors.muted}'
  search:
    backgroundColor: '{colors.base-200}'
    textColor: '{colors.base-content}'
    typography: '{typography.body}'
    rounded: '{rounded.field}'
    padding: '0 0.875rem'
  navigation:
    backgroundColor: '{colors.base-100}'
    textColor: '{colors.muted}'
  navigation-current:
    textColor: '{colors.base-content}'
  category:
    backgroundColor: '{colors.base-300}'
    textColor: '{colors.subtle}'
    rounded: '{rounded.field}'
    padding: '0.5rem 1rem'
  category-selected:
    backgroundColor: '{colors.base-content}'
    textColor: '{colors.base-100}'
  panel:
    backgroundColor: '{colors.base-200}'
    textColor: '{colors.base-content}'
    rounded: '{rounded.box}'
  ticket-date:
    backgroundColor: '{colors.base-content}'
    textColor: '{colors.base-100}'
    rounded: '{rounded.date}'
    width: '3.15rem'
    padding: '0.32rem 0.4rem 0.37rem'
  booking:
    backgroundColor: '{colors.base-200}'
    textColor: '{colors.subtle}'
    padding: '0.95rem 1.1rem'
  booking-wide:
    padding: '1.15rem 2rem'
---

# Sistema de diseño de Bolexa

## Overview

**La pulsera de acceso**

Dos pulseras entrelazadas dibujan la «x» de Bolexa. Ese cruce en menta permite reconocer la marca tanto en el icono del teléfono como en el nombre completo que acompaña al QR. La fotografía y el nombre del evento ocupan el cartel. La fecha, el lugar y el precio se leen a su lado.

La confianza se construye con datos que la persona puede comprobar. Antes de comprar, puede ver cuánto cuesta la entrada y si debe hacer fila. En la puerta, puede comprobar a nombre de quién está la entrada y si sigue vigente. «Nos vemos adentro.» cierra la portada con el mismo tono cercano con el que Bolexa explica cada paso.

**Rasgos de identidad**

- Nombre dibujado a mano con la «x» menta sobre tinta.
- Anton en los carteles de música y deporte. Onest para teatro, conferencias, otros eventos y datos de compra.
- Fecha recortada y perforación entre el evento y el precio o el acceso.
- Precio con servicio incluido y estado de la entrada expresado en palabras.

## Colors

La tinta azul verdosa mantiene un fondo estable aunque cambien la luz y los colores de cada fotografía.

### Menta

La menta une la «x» con la acción principal. Al pasar el puntero, el botón se aclara y conserva el texto en tinta. La menta de enlace destaca fechas, enlaces y navegación activa. Los iconos de ubicación, hora, avisos y perfil usan tonos neutros. La superficie de selección mezcla un 12 % de menta con el fondo del panel.

### Lavanda y estados

La lavanda distingue la revisión manual y las acciones secundarias del panel de demostración. El verde indica aprobación o validez, el ámbar señala espera o atención, el coral identifica errores y rechazos y el azul acompaña avisos informativos. Una entrada vencida o reembolsada lleva un estado neutro.

**Foco visible.** El contorno dorado de 2 px sigue al teclado. Deja 3 px de separación en botones y 2 px en campos. En tarjetas y enlaces de navegación, lleva el contorno 3 px hacia dentro para que se vea completo.

### Neutros

Usa tinta para el fondo, petróleo para paneles y petróleo claro para controles agrupados. El blanco frío destaca nombres y cantidades. La niebla acompaña etiquetas y titulares de entradas. El gris azulado sirve para detalles de lugar, ayuda y disponibilidad. Los bordes de los campos son más claros que los separadores de lista.

## Typography

**Cartel.** Para teatro, conferencias y la categoría «Otros», usa Onest de peso 760 al 84 % del tamaño del cartel y respeta las mayúsculas del título original. En los demás eventos, Anton en mayúsculas, de peso regular, concentra el nombre del evento en un bloque de hasta 13ch. En la portada amplia, el tamaño se ajusta con `clamp(3.45rem, 5.9vw, 5.7rem)`. Los carteles laterales usan hasta 12ch. En móvil, sus títulos pasan a Onest para caber en dos columnas.

**Interfaz.** Onest variable organiza el título de página, las secciones y los controles. Equilibra los saltos de línea de los títulos y permite que los nombres largos se distribuyan en varias líneas. Usa cifras tabulares en fechas, precios y contadores. El código manual de acceso usa letra monoespaciada.

**Lectura en la puerta.** El tipo de entrada va primero, en Onest de peso 660. Debajo se lee el nombre del titular y al lado se muestra el estado con texto e icono.

## Layout

- La portada centra el contenido en un ancho máximo de 80rem. En móvil, los márgenes son de 16px, suben a 20px desde 375px y a 24px desde 430px. Desde 40rem pasan a 2rem. Por debajo de 20rem se reducen a 0.5rem.
- En móvil, los eventos alternativos aparecen debajo del cartel principal. Desde 53rem, el cartel ocupa 1.92 partes del ancho útil y las alternativas ocupan una columna de una parte con un mínimo de 18rem.
- La cuadrícula de eventos deja 1.25rem entre tarjetas. Pasa de una a dos columnas desde 40rem y a tres desde 64rem. Si hay exactamente cuatro eventos en portada, se alinean en una fila desde 70rem.
- En la lista compacta, la miniatura y los datos comparten una fila. Desde 40rem, el precio se alinea a la derecha. Por debajo de 20rem la imagen pasa encima del texto.
- Los controles relacionados se separan normalmente 0.5rem. El interior de los paneles se adapta entre 1rem y 1.5rem. Las acciones principales admiten varias líneas al ampliar el texto.

## Elevation & Depth

**Profundidad por superficie.** Separa las tarjetas del fondo con un cambio de tono y un borde fino. Usa la sombra superior de la barra inferior y la sombra difusa de los menús para distinguir el contenido superpuesto.

En la portada, encuadra la foto con el punto de interés hacia la derecha (72 %). Dos degradados oscuros protegen el texto de la izquierda y funden la base de la imagen con el precio. Mantén el título como texto real sobre la fotografía.

Los controles cambian de color en 160 ms. Al pulsar, los botones se reducen al 98 % en 140 ms. El acercamiento de las portadas interactivas llega al 104 % en 350 ms. Respeta la preferencia de movimiento reducido y conserva las señales de foco y selección.

## Shapes

- El logotipo de `public/bolexa-wordmark.svg` conserva su proporción de 417 × 102. Reserva 5.1em × 1.25em en la cabecera y conserva «Bolexa» como texto accesible. En impresión y colores forzados se muestra ese texto. El icono de `public/bolexa.svg` reutiliza el mismo trazado de la «x».
- Los paneles tienen esquinas más amplias que los botones y campos. Las flechas del carrusel y el control de favoritos son circulares. Los filtros de categoría conservan las esquinas de un campo.
- La perforación de la entrada combina una línea discontinua de 1 px y dos recortes circulares de 1.08rem de diámetro. La fecha repite el recorte a pequeña escala y gira −8°. El día ocupa la parte superior y el mes abreviado aparece debajo.

## Components

### Botones

El alto mínimo habitual es de 2.75rem. La acción junto al precio alcanza 3rem. El botón principal usa menta y un reflejo interior fino. El botón con borde destaca una alternativa, mientras que el transparente acompaña acciones discretas. Al deshabilitar un botón, cambia el fondo a pizarra y el texto a gris azulado. Conserva el verbo que explica la acción.

### Búsqueda y filtros

El campo del catálogo mide al menos 3rem de alto. Al recibir foco, la lupa y el contorno pasan a dorado. Los campos con error usan coral para el borde y el foco. En portada, búsqueda y ciudad comparten un panel con divisor vertical. El botón «Buscar» aparece desde 48rem.

La categoría seleccionada invierte los colores, con texto en tinta sobre blanco frío. Expresa la selección también con `aria-pressed`. En las colecciones, un subrayado menta marca la opción activa.

### Navegación

En escritorio, la marca lleva al inicio y una línea de 2 px indica la página activa. En móvil, la barra inferior del comprador reúne cinco destinos con icono y texto. La página actual se distingue por la línea superior, el color menta y el peso de la etiqueta. En móvil, «Entradas» conserva el nombre accesible «Mis entradas». Reserva espacio para el área segura del teléfono. En el flujo de compra, deja libre ese espacio para la acción de pago. Con menos de 20rem, la navegación vuelve al flujo de la página en dos columnas.

El avatar de 36 px y la campana disponen de un área táctil mínima de 44 × 44 px. Usa coral cálido `#FF655D` para el globo de notificaciones y tinta oscura para la cifra. Por encima de 99, muestra «99+» y conserva el recuento exacto en el texto accesible. Con cero avisos, deja solo la campana.

Al abrir el menú, presenta primero el nombre y el correo, después las opciones del perfil y al final las acciones «Cambiar de rol» y «Cambiar de comprador» cuando correspondan. La guía y el reinicio se encuentran en el selector de la demo. La selección se conserva por pestaña y el reinicio requiere confirmación porque afecta al navegador completo. En el escáner, «En línea» indica conexión y «Guardado local» indica dónde están los datos.

### Cartel y precio

La franja bajo la perforación muestra «Desde», el importe y «Servicio incluido». Si hay fila, la acción dice «Ver fila virtual». Si se puede elegir una entrada, dice «Ver entradas». Si falta el precio, la portada ofrece «Ver evento». En la lista compacta, «Servicio incluido» aparece una vez junto al recuento de resultados.

### Resumen y pago

El importe de cada tipo incluye el servicio cuando la suma de los precios anunciados coincide con el total. El desglose conserva el subtotal y el cargo. Si la tarifa histórica o el redondeo por pedido impiden cuadrar los precios unitarios, identifica los importes sin servicio. El dominio que la persona debe comprobar acompaña la acción de pago incluso si se rellena primero la referencia.

### Entrada y QR

La entrada reúne evento, tipo, titular y estado. Solo una entrada válida muestra el QR, cuadrado sobre blanco, con «Ampliar QR» y «Ver código manual». Desde 48rem, la zona de acceso ocupa una columna de 20.5rem y la perforación pasa a ser vertical. El visor ampliado conserva la marca, el nombre del evento, el tipo de entrada y el titular. Cuando el código deja de estar disponible, explica el motivo en su lugar.

## Do's and Don'ts

### Sí

- Conserva el trazado original de la «x» en el logotipo. Para pestañas pequeñas usa la versión con más separación entre las bandas.
- Explica qué incluye el precio antes de que la persona elija una entrada.
- Identifica la demostración y distingue la reserva, el pago y la emisión de la entrada.
- Comprueba que el precio, el estado y la siguiente acción se lean al ampliar el texto.

### No

- No sustituyas el logotipo por el nombre escrito con una fuente de la interfaz.
- No uses el color como única señal de selección, error o validez.
- No presentes la demostración como una venta real ni añadas sellos o avales sin respaldo.
- No uses «Nos vemos adentro.» para confirmar un pago o una admisión.
