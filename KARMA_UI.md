# Karma UI V1.0 — revisión visual

Rama: `codex/karma-ui-v1`. Alcance: Work, Social (incluido portal), Care y Karma.
Money queda fuera. Network ya está en main y se excluye expresamente de esta publicación.
Su presentación anterior queda preservada mediante `design-system/exclusions.css`.

## Referencias y auditoría

Referencia principal: `Karma-UI-Master-V1.0.html`. Work V2.7 y Network V2.7 se
consultaron como ejemplos de aplicación visual, no como requisitos funcionales ni
fuentes de datos. No se ejecutó ni incorporó su lógica de demostración.

El repositorio usa React/Vite, un único Core para entidades y editores, módulos por
aplicación, una sidebar compartida y CSS específico por módulo. Las divergencias
principales eran colores literales de Social/Care, el portal siempre oscuro y una
paleta oscura exclusiva de Karma móvil. No fue necesario cambiar el modelo de
datos, las rutas, los permisos, los formularios funcionales o las integraciones.

## Sistema compartido

- `src/design-system/tokens.css`: variables `--ku-*` del maestro para ambos temas,
  con extensiones semánticas para superficies opacas de opciones nativas y formatos
  de contenido. Degradados, transparencias, colores, radios y fuente del maestro.
- `src/tokens.css`: compatibilidad de los nombres existentes con Karma UI. Los
  componentes actuales consumen estos alias sin duplicarse por aplicación.
- `src/design-system/components.css`: presentación común de tarjetas, botones,
  formularios, selectores, modales, tablas, calendario, pestañas, editor enriquecido
  y portal. La geometría funcional específica sigue en los estilos de cada módulo.
- `src/design-system/ThemeToggle.tsx`: un selector global, accesible y persistente
  con la clave `karma-ui-theme`; sincronización entre pestañas y fallback si el
  navegador bloquea localStorage. Inicialización antes del primer pintado en HTML.
- El rail cerrado pasa a 60 px, como la referencia; conserva expansión por hover y
  foco, accesos, drawer móvil y navegación existentes. No mueve el contenido al abrir.

Para ampliar el sistema, usar los tokens y componentes Core existentes. No copiar
paletas Light/Dark en un módulo. Network puede adoptar esta misma capa cuando su
implementación esté lista. No se añade ni habilita una aplicación en el backend.

## Versión local para validar

Desde la carpeta del repositorio:

```sh
npm run dev:ui
```

Abrir http://127.0.0.1:5178/#/work/dashboard. El selector está arriba a la derecha.
También están disponibles Social, Care y Karma desde la navegación; el portal de
muestra está en http://127.0.0.1:5178/portal.

Esta vista usa componentes reales y datos sintéticos en memoria. Las ediciones se
pierden al recargar. La configuración de Vite sustituye el cliente de datos solo
para este comando y bloquea fetch externo. No sirve para probar publicaciones,
correos, OAuth, cargas de archivos o acciones remotas. `npm run dev` y `npm run build`
conservan la configuración normal; no incorporan el cliente simulado.

## Verificación

- TypeScript y `npm run build`: correctos. Continúa el aviso de tamaño del bundle
  principal; no se ha modificado la arquitectura de carga en este rediseño.
- `npm test`: 173 pruebas correctas tras incorporar las novedades de main.
- Matriz de navegador reproducible en `tests/browser/karma-ui.mjs`: 13 rutas,
  Light/Dark, anchos 1440/768/390/320; comprueba desbordamiento, errores y capturas.
  Incluye además edición de una tarea en memoria, persistencia tras recargar,
  modales y portal/preferencias en escritorio y móvil.
- Pruebas visuales con Chrome y backend sintético. No equivalen a una nueva
  certificación de integraciones externas ni a pruebas en iPhone físico.

El script de navegador necesita Playwright disponible (fuera de las dependencias
productivas). Puede indicarse su módulo con `PLAYWRIGHT_MODULE`; las capturas se
escriben en `QA_SCREENSHOT_DIR` o `/tmp/karma-ui-review`.

No se han modificado bases de datos, migraciones, funciones de servidor, permisos,
conexiones o lógica de negocio. La publicación ha sido autorizada; seguimiento y punto de retorno en KARMA_UI_RELEASE.md.
El diseño ha sido aprobado por el usuario.
