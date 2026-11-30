# Karma UI V1.0 — publicación autorizada

Aprobación del usuario: 30/11/2026. Alcance visual: Work, Social/portal, Care y Karma.
Network y Money están excluidos. La publicación afecta únicamente al frontend.

## Punto de retorno

Commit de producción previo: `a00651b557fa7d72c386ebb1d40ce2a27ccc544f`.
Etiqueta prevista: `rollback/karma-ui-v1-20261130`.
Build previo de Cloudflare: `24aa7f90-11d9-43f9-ac99-236ee0017e01`, correcto.

Para revertir esta entrega, revertir el commit de fusión de su PR con `git revert
-m 1 <merge_commit>` sobre el main vigente y publicar mediante el flujo habitual.
Esto retira únicamente Karma UI y conserva las funcionalidades previas, incluido
Network. No restaurar bases de datos ni ejecutar migraciones. Si se usa el commit
etiquetado para un rollback completo, comprobar antes que no se pierdan cambios
posteriores independientes. No se ha ejecutado ninguna reversión.

## Compatibilidad con main

La rama integra main hasta el commit de retorno. Se conservaron los cambios recientes:
orden manual de tareas, visor/descarga de adjuntos, diarios compactos, acciones de
credenciales, avisos por proyecto, Drive desde Conexiones y tipo de cuenta Instagram.
Los conflictos se limitaron a documentación y estilos globales; se conservaron ambos
conjuntos de cambios. Las nuevas funciones no se sustituyeron por versiones antiguas.

Network ya estaba publicado en main. No se modifica su módulo, sus datos ni su
puente con Money. `design-system/exclusions.css` preserva los valores previos de la
capa compartida cuando Network está activo y Karma UI no se aplica a esa pantalla.
Su selector de tema no se muestra allí. Una prueba compara estilos calculados de
navegación, formularios, botones, tarjetas y tablas contra el commit previo en
1440/390/320 px y con ambas preferencias de tema guardadas.

## Integraciones — lectura previa

Backend Workspace `wrkoskqfjuefgrwhymqu`: ACTIVE_HEALTHY.
Funciones existentes activas, sin despliegues ni modificaciones en Supabase.

- Drive: 2 conexiones con estado connected.
- Instagram: 4 conexiones connected; 4 sincronizaciones sin last_error.
  Última sincronización observada: 30/11/2026 23:06 CET. Cola: 3 programadas y
  9 publicadas. No se ejecutó ninguna publicación de prueba.
- Care: 2 instalaciones conectadas, ambas vistas en las últimas 24 horas.
- Portal/SMTP: 8 envíos registrados y 5 omisiones históricas; sin cola pendiente,
  fallida o ambigua al consultar. No se envió ningún correo de prueba.
- Cron de sincronización, publicación confirmada, notificaciones y limpieza activo.

Estos estados se consultaron sin leer credenciales. Son una comprobación de salud,
no una nueva autorización OAuth ni una prueba de envío real a terceros.

## Verificación de código

173 pruebas frontend correctas y build/TypeScript correcto tras integrar main.
El diff contra main no cambia `supabase/`, `workers/`, `src/lib/`, los módulos Network,
los clientes de integración ni la lógica de datos/edición/ordenación de tareas.
Dependencias y lockfile conservados exactamente como en main.
La configuración de pruebas separada conserva los shims del visor DOC incorporados
recientemente; el cliente simulado nunca se utiliza en el build productivo.

La verificación pública del despliegue y su commit de fusión se registran en el
informe de entrega y en el historial de la PR. No se cambia el backend ni se
reprocesan colas como parte de esta publicación.
