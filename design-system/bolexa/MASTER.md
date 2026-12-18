# Bolexa · Sistema de diseño

El tema de daisyUI y las clases compartidas viven en `src/styles.scss`. Comprador, organizador y control de acceso usan los mismos componentes de `src/app/shared/ui` y campos de `src/app/shared/form-fields`.

## Identidad y color

El símbolo de entrada con la B se sirve desde `public/bolexa.svg`. Usa `brand-link` junto al nombre visible. Inter variable se sirve localmente con el subconjunto latino.

| Uso                            | Token                        | Color                     |
| ------------------------------ | ---------------------------- | ------------------------- |
| Fondo, panel y nivel elevado   | base-100, base-200, base-300 | #05070D, #090D18, #101626 |
| Texto, metadatos y separadores | base-content, muted, line    | #F8FAFC, #A6B2C7, #253045 |
| Acción, enlace y foco          | primary, link, focus         | #389AFF, #73BAFF, #7ECAFF |
| Secundario y acento            | secondary, accent            | #B39AFF, #23D3EE          |
| Éxito, aviso y error           | success, warning, error      | #22C55E, #F59E0B, #FF7F8C |

Usa el color de contenido del tema para el texto de cada botón sólido. Acompaña el color de un estado con una etiqueta explícita.

## Jerarquía y composición

- Usa `page-title` para el título de la página y `eyebrow` para una categoría breve. En las áreas operativas, `workspace-heading` reduce el título y separa el encabezado de los datos.
- La escala base es de 4 px. Separa controles por 8–12 px, agrupa contenido con 16–24 px y deja 32 px entre secciones.
- Usa `panel` para una superficie con borde de 1 px y radio de 16 px. Aplica el espaciado según el contenido. Reserva la sombra para contenido flotante.
- Usa `numeric` en importes y métricas. Para la fecha y el importe usa los formateadores compartidos.
- La navegación usa `nav-strip` y `aria-current="page"`. La página activa se distingue también por el subrayado.

## Interacción y accesibilidad

Usa `btn btn-primary` para la acción principal y `btn-outline` o `btn-ghost` para acciones auxiliares. Los campos agrupados en `form-control` tienen etiqueta visible, borde de foco y un estado de error asociado por `aria-describedby`. Los errores urgentes usan `role="alert"` y las confirmaciones, `role="status"`.

Comprueba teclado, movimiento reducido, títulos largos y anchos móviles de 320–390 px. Verifica en escritorio que las columnas y los estados vacíos sean legibles. Ejecuta las pruebas con `npm test -- --watch=false` y compila con `npm run build`.

[Patrón del catálogo](pages/events-list.md)
