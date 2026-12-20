# m

Madre Studio es una SPA de edición y atomización de contenido editorial.

## Estructura de frontend

- `index.html`: estructura de la SPA y referencias a recursos.
- `css/base.css`: tema, colores y estilos base.
- `css/responsive.css`: distribución, componentes y ajustes adaptables.
- `css/components.css`: paneles, diálogos, progreso, exportación y controles.
- `css/editor.css`: presentación editorial, Markdown y estilos de impresión.
- `js/tailwind-config.js`: configuración de colores de Tailwind.
- `js/app.js`: estado, navegación, interfaz y generación de contenido.
- `js/api.js`: configuración de API, modelos e integración de generación.
- `js/rendering.js`: renderizado, editor Markdown y exportaciones.

Los scripts locales se cargan al final del documento en orden de dependencia. Las funciones permanecen globales para que los manejadores de eventos del HTML y los módulos de la SPA puedan invocarlas.
