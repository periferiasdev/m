# m

Madre Studio es una SPA de edición y atomización de contenido editorial.

## Estructura de frontend

- `index.html`: estructura de la SPA y referencias a recursos.
- `css/`: hojas de estilo base, adaptables, componentes y editor.
- `js/app.js`: estado, navegación e interfaz.
- `js/api.js`: configuración de claves, proveedores, búsqueda web y generación.
- `js/rendering.js`: renderizado, editor Markdown y exportaciones.
- `js/tailwind-config.js`: configuración de colores de Tailwind.

Gemini se usa como proveedor principal. Ante errores de cuota, red o disponibilidad, OpenAI se usa como respaldo si hay una clave configurada. Las claves se guardan en localStorage del navegador.
