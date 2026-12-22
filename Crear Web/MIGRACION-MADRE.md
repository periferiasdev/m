# Migración MADRE — Crear Web

## Objetivo

Unificar las aplicaciones de `Crear Web` bajo los servicios compartidos de MADRE sin perder funciones ni datos existentes. La migración se ejecuta por etapas y se valida antes de integrar cambios en `main`.

## Alcance inventariado

- [x] Nexus Studio (`crearweb.html`): generación de contenido/código, Chispa Web, IDE y tareas IA conectados a configuración global MADRE; persistencia namespaced de resultados/tareas; preview con iframe sandbox (`allow-scripts`, sin `allow-same-origin`). Pendiente QA funcional en navegador.
- [x] Prompt Master (`PromptMaster.html`): generación de prompts, código y servicios API conectada a la clave/modelo global MADRE; valida HTTP y respuesta vacía; persiste brief, opciones y resultado con `MADRE_DATA`; mantiene copia y descarga.
- [x] Cursos (`cursos.html`): auditoría funcional; SPA informativa estática con navegación, contenidos, recursos, FAQ, stepper, modales y copia de prompts. No mantiene formularios, cuentas ni estado de negocio que requieran migración de datos.
- [ ] AppStudio Nexus (`microapps1.html`): catálogo, generación e instalación de microapps, IDE, Kanban, notas, Pomodoro y backup.
- [x] Nexus Servicios (`nexus.html`): chat IA conectado a API global MADRE y persistencia del historial; formulario guarda leads en namespace MADRE con nombre/email/negocio/servicio/mensaje; panel muestra registros locales reales y elimina datos/métricas ficticios; login informa que no hay autenticación real. Pendiente backend para recepción remota y autenticación.
- [x] Suite Creativa (`suite_creativa.tsx`): fuente conectada a clave/modelo global MADRE para Gemini texto/visión, Imagen y TTS; persiste tablero, preferencias y resultados textuales en namespace propio. Las salidas binarias temporales no se guardan.
- [ ] Confirmar el nuevo build CI con Tailwind compilado y persistencia de bundle/lockfile. Suite Creativa ya tiene entrada HTML, bootstrap React, Vite y registro en launcher apuntando a `build/suite-creativa/suite-creativa.html`; el workflow compila y persiste el bundle en la rama.

## Hallazgos que condicionan la migración

1. El launcher MADRE registra cinco aplicaciones HTML; Suite Creativa no está integrada.
2. `plantilla/js/api-bridge.js` centraliza credenciales/modelo para determinadas llamadas, pero no migra el almacenamiento de trabajo de cada app.
3. El bridge intercepta Gemini `generateContent` y endpoints OpenAI; no cubre Gemini Imagen (`predict`) ni TTS.
4. AppStudio conserva estado de tareas, notas, apps instaladas y foco en claves locales propias. La migración debe importar esos datos antes de retirar compatibilidad.
5. El generador de microapps de AppStudio no usa IA todavía: devuelve una plantilla simulada.
6. El acceso administrativo de Nexus Servicios es simulado; no debe presentarse como autenticación real.
7. La calculadora del catálogo ya fue sustituida por operaciones básicas acotadas; la revisión estática no encuentra llamadas a `eval()` en AppStudio.
8. Los dos iframes de AppStudio ahora conservan `allow-scripts` pero eliminan `allow-same-origin`, reduciendo el acceso del código generado al origen contenedor. El contenido ejecutable sigue siendo código no confiable y requiere QA de aislamiento en navegador.
9. Las claves de proveedor no deben exponerse a todas las apps en un despliegue público; el modo de producción necesita un backend/proxy con secretos del lado servidor.

## Secuencia de implementación

### Etapa 1 — Contratos y compatibilidad
- [x] Integrar Nexus Studio con `MADRE_DATA` y `MADRE_API` existentes; la app usa configuración general y deja de escribir una clave Gemini propia.
- [ ] Definir y probar contratos estables completos para configuración, almacenamiento, IA y eventos MADRE.
- [ ] Mantener lectura/importación de claves y datos legacy sin crear nuevas claves particulares.
- [ ] Añadir pruebas de compatibilidad y evitar borrar datos locales automáticamente.

### Etapa 2 — Datos compartidos
- [x] Crear un Data Manager versionado con namespaces por aplicación.
- [x] Integrar la importación no destructiva de `nexus_tasks`, `nexus_notes`, `nexus_installed_apps` y `nexus_focus` en AppStudio. Las claves legacy se conservan.
- [ ] Proveer exportación/restauración y manejo de errores de cuota/corrupción.
- [ ] No borrar claves antiguas hasta verificar una importación correcta.

### Etapa 3 — IA y generación
- [x] Sustituir el generador simulado de AppStudio por una llamada Gemini `generateContent`, que usa el modelo/clave del API Bridge MADRE cuando la app se abre en el launcher.
- [ ] Validar respuestas HTTP, errores, límites de tamaño y contenido de código.
- [ ] Extender el servicio multimedia para Imagen y TTS con credenciales protegidas.
- [x] Nexus Studio consulta el modelo elegido en MADRE y maneja errores HTTP/respuestas vacías.
- [ ] Unificar y validar selección de modelo en todas las aplicaciones.

### Etapa 4 — Seguridad y flujos reales
- [x] Sustituir `eval()` de la calculadora por operaciones permitidas y validadas; revisión estática de AppStudio sin `eval()`.
- [x] Nexus Studio ejecuta la vista previa en un iframe con sandbox `allow-scripts` sin acceso `allow-same-origin`.
- [x] Endurecer los dos previews de AppStudio: quitar `allow-same-origin` y conservar ejecución de scripts dentro de sandbox.
- [ ] Validar en navegador que las microapps no puedan acceder al almacenamiento, DOM ni contexto del launcher; revisar además carga de recursos externos.
- [x] Nexus Servicios ya no confirma inicios de sesión simulados; avisa que no hay servicio de autenticación.
- [ ] Implementar autenticación real y autorización del panel antes de exponer datos personales.
- [ ] Definir backend seguro para formularios/leads y avisos de privacidad. La persistencia actual es local al navegador, no sincroniza ni notifica al equipo.

### Etapa 5 — Integración y QA
- [x] Preparar entrada HTML, bootstrap React, configuración Vite y workflow CI para compilar Suite Creativa y publicar un artefacto de 14 días.
- [ ] Confirmar el build CI que genera `package-lock.json` y los archivos compilados, verificar la ruta publicada y ejecutar QA funcional en navegador.
- [ ] Verificar cada acción visible, estados vacíos, errores y exportaciones.
- [ ] Ejecutar pruebas de regresión en escritorio y móvil.
- [ ] Documentar variables, endpoints y pasos de despliegue.

## Criterios para cerrar la migración

- Todas las apps consumen la configuración global de modelo/API sin formularios locales duplicados.
- Los datos existentes se conservan y pueden exportarse/restaurarse.
- Ninguna función anunciada como IA es una simulación.
- No hay autenticación simulada presentada como real.
- No se usa `eval()` para ejecutar entradas de usuario.
- Imagen y TTS tienen rutas de servicio explícitas y errores controlados.
- Suite Creativa se compila, abre desde el launcher y tiene sus dependencias documentadas.
- Los flujos críticos pasan pruebas funcionales; no alcanza con una revisión estática.

## Estado de esta rama

- Data Manager creado y AppStudio migrado a namespace MADRE con importación no destructiva.
- Nexus Studio conectado a Data Manager y API global: conserva resultados/tareas, utiliza el modelo general y aísla la vista previa con sandbox.
- Prompt Master conectado a Data Manager y API global: conserva brief/opciones/resultados, y distingue correctamente generación de prompts, código y arquitectura de servicios API.
- Nexus Servicios deja de simular envíos/login: las solicitudes y el historial del chat se guardan en el navegador mediante `MADRE_DATA`; el chat usa el modelo global y errores explícitos. Se eliminaron leads y métricas de ejemplo. El formulario todavía no envía datos a un servidor.
- Cursos se mantiene como SPA informativa estática, sin persistencia de datos de usuarios que migrar.
- Suite Creativa tiene su fuente actualizada para clave/modelo globales y persistencia MADRE; permanece pendiente de compilación e integración, por lo que no se declara operativa dentro del launcher.
- Cursos se conserva como SPA informativa estática; no requiere almacenamiento de usuario.
- Suite Creativa tiene fuente actualizada para usar la configuración global y persistencia MADRE; falta build e integración, por lo que no se declara operativa desde el launcher.
- El launcher inyecta el API Bridge en las apps. Nexus Studio, Prompt Master, AppStudio y Nexus Servicios incluyen Data Manager explícitamente.
- Las claves y datos legacy no se eliminan.
- Pendiente: revisión de las demás aplicaciones, QA real en navegador/móvil, pruebas de regresión y revisión de seguridad de extremo a extremo. Los cambios de esta rama todavía no están fusionados en `main`.


## Actualización de seguridad — 22/12/2026

- AppStudio: se retiró `allow-same-origin` de los dos iframes que renderizan código editable o generado. Se mantiene `allow-scripts` para conservar la funcionalidad de preview, con origen opaco del documento embebido.
- AppStudio: se confirmó por revisión estática que el generador llama a `generateContent` y que el API Bridge reescribe el modelo y agrega la clave configurada globalmente. La clave sigue siendo accesible desde el cliente del navegador: esto centraliza configuración, pero no constituye protección de secretos.
- QA pendiente: probar aislamiento real de los iframes, compatibilidad de microapps existentes, flujos móviles y comportamiento ante fallos de almacenamiento/API.
- Build pendiente de Suite Creativa: no se encontró `package.json`, `tsconfig.json` ni configuración Vite en la raíz. La fuente TSX todavía no está compilada ni enlazada desde el launcher; antes de crear una receta de build hay que determinar las dependencias y el entorno previsto del proyecto.


## Actualización de integración API — 22/12/2026

- Se añadió la carga explícita de `plantilla/js/api-bridge.js` en `crearweb.html`, `PromptMaster.html`, `microapps1.html` y `nexus.html`. El launcher ya inyectaba el puente al cargar las apps; la inclusión explícita evita depender de esa inyección tardía y permite que la configuración global esté disponible antes del código principal. El guard `__MADRE_API_BRIDGE__` evita inicializaciones duplicadas en cada documento.
- Se limitó el atributo `allow` del iframe del launcher a lectura/escritura del portapapeles; se retiraron permisos de cámara y micrófono que no se justifican en estas cinco apps.
- Suite Creativa continúa como fuente TSX sin build ni registro en launcher. Su endpoint de Imagen y el modelo especializado TTS no se deben confundir con el selector general de modelos de texto; requieren validación de disponibilidad y compilación antes de exponerlos como funciones operativas.
- Pendiente de QA: comprobar orden de carga, llamadas de Gemini en las cuatro apps, selector de modelos, configuración heredada, permisos del launcher y los flujos de error. La clave API sigue en el cliente y debe migrarse a un proxy backend para despliegue público.


## Actualización de build Suite Creativa — 22/12/2026

- Se identificaron las dependencias directas de la fuente: React, React DOM y Lucide React. Se añadieron versiones directas fijadas en `package.json` y configuración Vite para compilar la entrada `Crear Web/suite-creativa.html`.
- Se añadieron `suite-creativa-main.tsx` como bootstrap React y `suite-creativa.html` como punto de entrada. La compilación genera el sitio estático en `dist/crear-web`.
- Se añadió el workflow `.github/workflows/build-crear-web.yml` para instalar dependencias, ejecutar Vite y conservar el artefacto `suite-creativa-build` durante 14 días.
- No se registró todavía la app en `Crear Web/index.html`: el launcher apunta a recursos versionados y el artefacto de CI aún no tiene una ruta de publicación persistente. Registrar un destino inexistente dejaría una tarjeta rota.
- Limitaciones pendientes: no se pudo generar `package-lock.json` en el entorno de trabajo por falta de respuesta del registro npm; el workflow fija versiones directas, pero aún no garantiza resolución transitiva reproducible. El HTML usa Tailwind Play CDN para mantener los estilos utilitarios de la fuente; debe reemplazarse por CSS compilado antes de producción. Tampoco se ha ejecutado todavía un build CI ni una prueba de navegador.
- Seguridad: las llamadas a Imagen y TTS siguen utilizando la clave del navegador; el API Bridge general no las protege. Se requiere proxy backend antes de publicar el servicio con una clave compartida.


## Actualización de integración Suite Creativa — 22/12/2026

- La primera compilación de Suite Creativa con React/Vite finalizó correctamente en GitHub Actions (run 3). Se generó el artefacto temporal `suite-creativa-build`.
- Se sustituyó Tailwind Play CDN por Tailwind CSS compilado con PostCSS. Se añadieron `tailwind.config.js`, `postcss.config.js` y `Crear Web/suite-creativa.css`; el bootstrap importa la hoja de estilos local.
- Vite ahora emite el sitio estático en `Crear Web/build/suite-creativa`, con rutas relativas para sus assets.
- Se registró Suite Creativa en el launcher de `Crear Web/index.html`, apuntando a `build/suite-creativa/suite-creativa.html`.
- El workflow genera el lockfile cuando falta, instala con `npm ci`, compila y, en eventos push de esta rama, guarda `package-lock.json` y el bundle generado en el mismo branch. La ruta de build queda excluida de los filtros para evitar ejecuciones recursivas.
- La nueva ejecución de CI (run 9) está en cola al momento de esta actualización; hasta que termine no se considera validada la persistencia del bundle ni el lockfile. Tampoco se ha realizado QA en navegador.


### Verificación CI y publicación de Suite Creativa (22-12-2026)

- La compilación Vite de producción completó correctamente: 1.577 módulos transformados.
- Se publicó el artefacto `suite-creativa-build` (HTML + CSS + JS); tamaño ZIP 65.967 bytes.
- El lockfile `package-lock.json` y los tres archivos de salida quedaron confirmados en la rama `feat/madre-migracion-crear-web`.
- El job de la ejecución 9 terminó con fallo únicamente en el push de publicación: una ejecución concurrente había avanzado la rama (`fetch first`). No fue un fallo de npm ni de Vite.
- Se corrigió el workflow con concurrencia por referencia, rebase de cambios remotos y recompilación sobre el árbol actualizado antes de publicar.
- Pendiente: comprobar una nueva ejecución limpia del workflow y realizar QA funcional en navegador. La compilación CI no sustituye pruebas de interacción ni valida integraciones Gemini en producción.
