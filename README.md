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

## Salida editorial

Las nuevas generaciones usan un objeto `unidad_editorial` como base factual compartida y `formatos` con exactamente seis productos: `articulo_web`, `reel_60s`, `podcast_primera_hora`, `carrusel_instagram`, `newsletter` y `whatsapp`. El artículo reúne redacción y metadatos SEO. La validación exige cinco segmentos para el Reel y ocho diapositivas para el carrusel. Las versiones antiguas del historial conservan compatibilidad de lectura.

