## Social: plan mensual (2026-12-07)

Boceto por proyecto y mes, feed de tres columnas, calendario y lista de producción con guardado independiente. No programa ni envía contenidos. Ver [detalle, permisos y comprobaciones](SOCIAL_MONTHLY_PLAN.md).

# CRM único — 2026-12-02

Money maestro; Workspace proyección con IDs y metadata conservados. API autenticada,
versiones e idempotencia, sincronización periódica con recuperación. Fichas comunes,
archivo/restauración e indicador de datos incompletos. Migraciones aplicadas, Edge
CRM v3 y documentos v10. 161 clientes, 12 discrepancias conservadas.
Builds y validación esencial correctos. Frontend publicado en main b22e4ef;
Cloudflare correcto, HTML y bundles públicos contrastados con build local.
23 valores complementarios recuperados y 8 empresas incorporadas al maestro.
Cron operativo, acceso no autenticado rechazado; históricos y relaciones intactos.
Detalles: CRM_UNIFIED.md.

# KARMA WORKSPACE — CURRENT STATE

## Nuevos modelos documentales — 2026-12-02

Cuatro modelos en Karma → Documentos: mantenimiento intacto, servidor/dominio,
diseño web y redes sociales. Plantillas versionadas con auditoría del Word de origen,
formularios y listas dinámicas, cálculos en servidor, filtros cliente/modelo/estado.
Mismo motor de PDF, firma, evidencias y correo; sin migraciones ni alteraciones de
documentos existentes. Edge documents v8 ACTIVE. Frontend publicado en main (`433df19`); Cloudflare correcto y HTML/bundles públicos
contrastados byte a byte con el build local.
184 pruebas frontend, 13 Deno, tipos Edge, build y dos regresiones SQL locales correctos.
PDF y formularios revisados con datos ficticios; no envíos ni firmas reales de prueba.
Detalles y criterio de prorrateo diario en DOCUMENTS_SIGNATURE.md. Próximo paso:
validación funcional real de envío y firma por Dani.

## Documentos y firma — 2026-12-01

Motor documental en Karma → Documentos y portal público `/firma`, con CRM compartido,
versiones inmutables, OTP por correo, firma cliente/Karma, PDF original/final, evidencias
encadenadas y cola de entrega. Única plantilla: 16 cláusulas del DOCX definitivo,
58 bloques comprobados literalmente; ficha interna excluida. Migraciones de motor
y firmantes aplicadas; Edge `documents` desplegada. SMTP de info@karmawebs.com
autenticado con su secreto independiente; Social intacto. 177 pruebas frontend,
6 Deno, SQL local y build correctos. No se crearon datos ni enviaron correos de
prueba en producción. La validación funcional completa corresponde a Dani.
Detalles, límites y reversión: `DOCUMENTS_SIGNATURE.md`. PR #31 integrada en
main (`2894355`), build Cloudflare correcto. HTML y bundles públicos coinciden
byte a byte con la compilación local; biblioteca y portal publicados.


Corrección de guardado de firma: Edge `documents` versión 6 activa. Resuelta la
interop CommonJS de UPNG que producía `UPNG.decode is not a function`; cuatro
regresiones PNG y las dos pruebas PDF pasan. Sin alterar contratos ni firmas.

Configuración independiente de datos y firma de Karma en la biblioteca. Datos por
defecto para nuevos contratos y firma reutilizable con autorización expresa del
usuario; desactivada hasta configurarla. Primera publicación copia la firma en
la misma transacción del enlace, con evidencia y comprobación del representante.
No se modifican contratos emitidos. PDF descargable incluye firmas registradas.
Migración `20261201164838_document_karma_profile` aplicada; Edge documents v7.
7 pruebas UI documentales, 7 Deno, SQL local y build correctos.

## Network → Money — publicación aprobada, 1 diciembre 2026

Usuario aprobó la versión y su publicación. Rama `codex/network-money-karma-ui`:
/#/network/* enlaza al Money2 real /?seccion=network/<sección>; Network retirado del
selector. Sin cambios de Work/Social/Care/Karma ni de sus conexiones. 173 tests y build.

Migración aplicada `20261201130553_network_moved_to_money_readonly`: solo las 10 tablas
Network quedan en lectura; comprobado que el bloqueo intercepta escrituras sin cambiar
filas. Snapshot final idéntico al destino Money (53 contratos, 92 renovaciones).
La fuente se conserva y no se reutiliza como escritor. Rollback SQL condicionado a
reconciliar cualquier escritura posterior de Money; no restaurar toda la base.
Money2 PR #1 fusionada como a018a1f5e4456b12f4800d9e0ff0fc37899e10ce.
Base reversión Workspace: a9c678e2fddd95d55379201ac368c65a8673bcc6,
etiqueta remota rollback/network-money-20261201. Publicación de esta rama coordinada
con la verificación pública de Money. Registro final en el informe de entrega.

## Karma UI V1.0 — publicación autorizada, 2026-11-30

Diseño aprobado por el usuario. Rama `codex/karma-ui-v1` integrada con main
`a00651b557fa7d72c386ebb1d40ce2a27ccc544f`, punto de retorno previo al despliegue.
Work, Social/portal, Care y Karma comparten tokens/tema persistente. Network y Money
excluidos: se preserva el estilo previo de Network con una frontera CSS verificada.
Orden de tareas, adjuntos, diarios, Drive, Instagram y avisos recientes conservados.

173 tests y build/TypeScript correctos. Backend saludable; Drive 2/2 e Instagram
4/4 conectados, sync sin errores, Care 2/2 con actividad reciente y SMTP sin cola
fallida/pendiente. Solo consultas de lectura: sin cambios de datos, migraciones,
permisos, funciones, credenciales ni colas. Detalle y reversión: KARMA_UI_RELEASE.md.
Vista de pruebas: `npm run dev:ui`. Verificación pública pendiente del merge/CI;
se registrará en la entrega. Safari/iPhone físico sigue fuera de la cobertura.

## Network — 2026-11-30

Módulo nativo de seis secciones, tema negro acotado y navegación compacta compartida.
Contratos con líneas de hosting/dominios/correos/extras, una renovación por ciclo,
histórico protegido y siguiente ciclo atómico. Fechas comerciales separadas de las
técnicas. CRM consultado directamente en Money mediante puente autenticado de
lectura; sin CRM nuevo ni facturas, movimientos o cobros generados.

Backups previos guardados fuera de git. Importación contrastada: 78 referencias,
5 alojamientos, 53 contratos, 56 servicios, 92 ciclos (47 históricos / 45 por verificar).
Las 55 filas comerciales originales y sus 4.815 € se conservan; no representan deuda.
Massein: un ciclo de 110 € con dos dominios independientes. 29 clientes vinculados
por evidencia exacta y 24 por revisar; 12 costes de dominio desconocidos y una tarifa
de hosting sin definir. Incidencias y fuentes originales conservadas.

SQL transaccional, 170 pruebas frontend, revisión Chrome 1440/390/320, persistencia
real de incidencia temporal y acceso al CRM verificados. Documentación técnica,
límites, importador y rollback: `NETWORK.md`. Publicado en main/Cloudflare (PR #27);
bundle servido contrastado y 18 vistas autenticadas de producción sin errores,
incluido el puente real con Money y navegación por los otros cuatro módulos.

## Social — Drive en Conexiones, 2026-11-27
La ficha Social muestra Instagram, Facebook y Google Drive (TikTok oculto). Drive comparte el selector de Publicaciones y su raíz por proyecto: consulta estado/carpeta, acceso directo y cambio con los permisos existentes. Nueva acción de solo lectura status en social-drive-oauth, versión 8 activa; sin cambios de esquema ni reconexiones. Build, 150 pruebas frontend y escenario Edge simulado correctos. Pendiente comprobar UI autenticada tras despliegue.

## Vista previa de adjuntos de tareas — 2026-11-27

Editor Core compartido por Work, Social, Care y Karma: clic en adjunto guardado o local pendiente, modal independiente con descarga del original y cierre sin guardar ni cerrar la tarea. JPG/PNG y PDF (visor nativo), DOCX con renderizado local en sandbox sin servicios externos, DOC antiguo con extracción de texto en worker aislado y límite de tiempo; formatos restantes descargables. Descarga por la ruta Storage autenticada si existe, fallback a URL heredada solo cuando no hay ruta. Sin cambios de esquema, permisos ni datos. Reuniones Social que reutilizan el editor heredan el visor.

Verificación: build y 147 pruebas automatizadas, render de un DOCX real y extracción de un DOC binario con el worker compilado. Pendiente comprobación del visor nativo en Safari móvil y sesión real de producción.

## Instagram 3:4 — 2026-11-23

Publicación inmediata de JPEG 1080×1440 (3:4) verificada de extremo a extremo en @karmawebs, sin recorte, desde Workspace Social mediante Meta Graph API. El validador compartido de frontend y Edge Function `social-instagram-publish` admite 3:4 a 1,91:1 para imágenes del feed. PR #21 fusionada; Edge Function Workspace v8 desplegada y activa. Se elimina el aviso experimental de la interfaz. La publicación programada aún requiere una prueba real de extremo a extremo; no asumir compatibilidad garantizada en todas las cuentas o futuros cambios de Meta.


## Atajos macOS — 2026-11-16

Endpoint exclusivo `https://karma-task-shortcut.infokarmawebs.workers.dev/tasks`, Worker
independiente + Edge Function `karma-shortcut`. Bearer de 256 bits, hashes/credencial
interna en secrets, validación estricta de title, destino Karma fijo, límite aproximado
10/min por ubicación Cloudflare. Reutiliza kw_tasks y defaults, sin tablas nuevas ni
cambios RLS. INSERT Realtime y refresco al recuperar foco solo para tareas Karma.
Instrucciones y rotación: KARMA_SHORTCUT.md. Token entregado por archivo privado fuera
del repositorio; no compartir el atajo con la credencial.

Prueba pública real HTTP 201: tarea `5b79ef12-a6d2-489a-a20f-8546763c000e`, título
“Prueba Atajos Karma · 16/11/2026”; confirmados proyecto interno, pending y normal.
Denegados token ausente/incorrecto, título vacío, inyección de destino y acceso directo
a Edge con token del atajo. Build OK; pruebas HTTP y suite frontend pasan. El navegador
de comprobación no tenía sesión; persistencia verificada por consulta de base de datos.
Queda configurar las acciones nativas y pegar el token en Atajos en el Mac.

Actualizado: 2026-10-25

## Construido
Frontend V1 React + TypeScript + Vite sobre `wrkoskqfjuefgrwhymqu`. Un único Core (`src/core`) para proyectos, tareas, eventos, diario, CRM, alertas, recursos, miembros y paneles configurables; módulos (`src/modules`) para dashboard/hitos Work, calendario/contenido Social y sitios/conexiones/consulta técnica Care. Shell responsive con navegación preparada para ramas.

CRUD compartido, archivo/restauración de proyectos y clientes, tareas independientes, detalle con tarjetas rápidas y tareas/eventos en columnas. Calendario muestra múltiples eventos por día. Recursos guardan enlaces/referencias, no contraseñas ni archivos binarios.

Auth con registro/confirmación, login, recuperación y pertenencia obligatoria. `info@karmawebs.com` se registró, confirmó y recibió rol `owner` por indicación del usuario. RLS permanece activo. Se corrigió la recursión preexistente de los helpers de membresía: migración `20261024101724_fix_workspace_membership_recursion`, aplicada y versionada. No se recrearon tablas.

## Verificado
Instalación, build/TypeScript y 13 pruebas de componentes/lógica. API pública responde sin exponer filas. SQL como `authenticated`: propietario accede; no miembro no puede leer, escribir ni autoasignarse membresía. Prueba transaccional de escritura/actualización/archivo del Core y módulos, con rollback. Navegador: acceso real de propietaria, creación de proyecto y tarea de prueba, detalle operativo. Los tests de componentes usan backend simulado; no sustituyen una validación de todos los flujos en navegador.

Producción `vjsmsekbsjngdtuxfbmu` no fue accedida ni modificada; no hubo migración de datos. Care legacy, tablas, plugin, RPC y funciones existentes no se modificaron. Quedan un proyecto Work y una tarea de prueba identificados como V1.

## Entorno de prueba publicado
Disponible en https://workspace.karmawebs.com y https://workspace.infokarmawebs.workers.dev. Cloudflare despliega `main`, publica `dist` con fallback SPA y usa variables Vite de build. Se corrigieron la rama seleccionada y una publishable key rechazada por el backend. El build valida el proyecto autorizado y consulta Auth para evitar publicar una configuración inválida. Sin secretos hardcodeados.

Verificado: build local y Cloudflare, 13 pruebas, rechazo de clave inválida, HTTPS del dominio, bundle público con configuración correcta, login en ambos dominios y recarga de ruta hash en navegador; fallback HTTP 200. Sesión real del propietario confirmada en el dominio publicado: rol owner, proyecto y tarea de prueba cargados desde Supabase y acceso conservado al recargar directamente el detalle del proyecto. No se modificaron Supabase de producción, datos ni Care legacy.

## Límites reales / siguiente paso
- `Karmawebs/social` devolvió 404 tanto por conector como por CLI: UI basada en su patrón documentado; falta contrastarla con la referencia real.
- Care técnico está integrado en lectura. Emparejamiento y ejecución remota permanecen en Care actual: `enqueue_care_action` es SECURITY DEFINER, ejecutable por anon y sin comprobación de identidad en su cuerpo. Revisar esa autorización con el plugin antes de exponer acciones en Workspace. No se ejecutaron acciones remotas ni se modificaron sitios reales.
- Listados acotados a 1.000 registros; pendientes paginación a escala, validación de recuperación por correo en el dominio definitivo y revisión visual móvil en dispositivo.
- Validar recuperación por correo en el dominio publicado; después abordar los puntos anteriores. Migración de datos reales únicamente tras aprobación.

## Sidebar reconstruida
Una sola implementación en `src/components/Sidebar.tsx` y `Sidebar.css`; retiradas las reglas de sidebar de `styles.css` y `work-v2.css`. Basada en el rail de `Karmawebs/work` (76/228 px, overlay fijo, transición 220 ms) con su asset real `assets/karma-compact.png`. Columna de iconos fija; selector integrado sin cambiar de orientación; labels fuera de la geometría de iconos. Navegación con scroll independiente en pantallas bajas, cuenta anclada abajo, drawer móvil separado y soporte de foco/reduced-motion. Nuevo proyecto abre el Editor compartido y navega al detalle al guardar. Sin cambios de backend ni escrituras de datos durante la verificación visual.

Verificado en navegador: cerrado/hover, iconos y contenido con coordenadas idénticas antes/después, Work/Social/Care y sus secciones, formulario nuevo proyecto, avatar, móvil 390×844 y pantalla baja 1000×500; sin overflow horizontal de página. Build OK. Tests: 12/14 pasan, incluida navegación y nueva prueba de creación desde sidebar con backend simulado. Dos fallos preexistentes en main siguen fuera de este cambio: botones sin nombre accesible en edición/archivo y validación de intervalo de eventos. Se actualizó la expectativa obsoleta del título del dashboard en el test de navegación.

## Refinamiento visual global
Sistema visual compartido en `src/tokens.css`: superficies neutras claras, negro, acento morado discreto, bordes/radios, escala tipográfica, espaciados existentes, controles y sombras. Aplicado directamente en estilos globales, Work y sidebar; sin capas nuevas de overrides. Tarjetas sin sombra, estados suavizados, iconos Lucide de grosor uniforme, formularios y modales más ligeros. No se cambiaron JSX/React, textos, datos, navegación ni estructura. Comprobación de declaraciones CSS: distribución, tamaños, columnas, padding/márgenes y breakpoints conservados.

TypeScript y build limpios. Tests 12/14: persisten únicamente los dos fallos preexistentes documentados. Inspección visual de Work, detalle Social, Care, modal, sidebar 76/228 con contenido fijo y móvil 390×844 sin overflow horizontal. No hubo escrituras de datos ni cambios de backend.

## Urgencia de proyectos
Semáforo compartido al extremo derecho de las pestañas en Work, Social y Care: rojo alta, amarillo media y verde baja. Guarda mediante `saveRow` en la prioridad existente (`high`/`normal`/`low`); `urgent` existente se muestra como alta. Selección accesible, bloqueo durante guardado y errores sin perder el estado anterior. Sin migraciones ni cambios en Care legacy. TypeScript/build OK; cuatro pruebas nuevas pasan. Suite: 16/18, con los mismos dos fallos preexistentes de edición/archivo e intervalo de eventos.

El kanban de Work muestra una única bola de urgencia a la derecha de cada tarjeta, derivada de la misma prioridad y correspondencia de colores del semáforo del proyecto.

## Care — Punto 8 (0.8.0), 2026-10-27

Acciones remotas integradas en el diagnóstico existente: plugin por `plugin_snapshots.slug` (plugin_file), tema por stylesheet y WordPress; confirmación obligatoria, estados de `action_jobs`, polling, cancelación pendiente e historial separado. Botones bloqueados hasta recibir diagnóstico de agente >=0.8.0.

Aplicada `20261027083945_care_remote_actions_080`: RPC de enqueue/cancel con auth y membresía del Workspace/proyecto Care; índice único por sitio activo; RLS de jobs, sites e installations; tokens del agente no accesibles al navegador; vínculo legacy protegido contra apropiación entre workspaces. RPC legacy de enqueue retirada de anon/authenticated. Pair/diagnostic siguen por care-agent service_role. Corregido reset de paired_at al reconectar.

`care-agent` v6 conserva verify_jwt=false para el protocolo del plugin, pero wake valida JWT con getUser, membresía, proyecto Care y trabajo pendiente antes de obtener la credencial; HTTPS y sin redirects con token. Fuente versionada en supabase/functions/care-agent.

Validación: build/TypeScript OK; 7 nuevas pruebas UI y pruebas del manejador Edge OK; prueba SQL transaccional pasa pairing, diagnóstico, Site Kit, alertas, destinos, duplicados, cancelación, aislamiento, protección de credenciales y denegación anon/no miembro. Las acciones de prueba nunca se confirmaron. Suite total 21/25: los mismos cuatro fallos de flows.test.tsx reproducidos en una copia limpia de main 24104eb (navegación/nuevo proyecto, edición-archivo, tareas independientes, rango de evento). Lectura visual del proyecto real tras RLS conserva conexión, diagnóstico, alertas, Site Kit e historial.

Plugin 0.8.0 preparado en Karmawebs/karma-care-plugin con motor reutilizado/corregido y pruebas de WordPress real desechable. No instalado en karmawebs.com; no se ejecutó ninguna actualización real ni se dejó ningún job pending/running. Instalación y primera actualización quedan manualmente al usuario. Ver CARE_REMOTE_ACTIONS.md para límites y pasos.


## Social — contenido y planificador, 2026-10-27

`kw_content_items.file_urls` confirmado en Workspace como jsonb NOT NULL DEFAULT []; sincronizado en Row/Insert/Update con Json. Editor dedicado compartido por calendario, gestor y detalle de proyecto: URLs externas ordenadas, primera portada, formato pastel, sin responsable/canal; conserva campos antiguos y estados/formatos previos, fecha de publicación y control de concurrencia. Sin migraciones ni Storage.

Calendario de publicaciones con círculos Post/Reel/Story, filtro por proyecto, intervalo local visible y paginación de 1.000 en 1.000; refresco tras cambios. Preview en portal, limitado al viewport, primera URL únicamente, enlaces Drive habituales y resourcekey, placeholder ante errores, apertura por clic y acceso por teclado. Móvil sin overflow horizontal.

Validación: `npm run build` pasa (TypeScript + Vite 8.3.5). 13 pruebas nuevas Social pasan, incluyendo edición heredada, concurrencia, orden de URLs, portada/fallback y 1.001 publicaciones. Suite completa: 34/38; permanecen cuatro fallos previos en flows (selector ambiguo Nuevo proyecto, botones de editar/archivar sin nombre, selector obsoleto del título de tarea y falta de validación del intervalo de eventos). Actualizadas pruebas antiguas del calendario al planificador de publicaciones. Componentes reales verificados en navegador con datos sintéticos y viewport 390×844: popup del extremo dentro de pantalla, placeholder, edición, URLs adicionales y formato pastel; consola sin errores/warnings. No se escribieron datos de prueba en Supabase.

## Social — Media Manager Fase 1, 2026-10-28

Bucket privado `social-media`, `kw_content_files`, reservas, guardado atómico con concurrencia, TUS por bloques de 6 MiB/progreso/reintento, selección múltiple/reordenación y previews firmadas. Calendario conservado; file_urls heredado sigue en fallback. Outbox transaccional y worker autenticado con Vault/cron cada 15 minutos limpian borrados confirmados y reservas abandonadas >24h. Sin Instagram/Drive ni borrado post-publicación.

Tres migraciones aplicadas: `20261027221638_social_private_media`, `20261028081818_social_media_cleanup_worker`, `20261028094130_social_upload_limit`. Tipos regenerados; sin secretos cliente. **Usuario acepta 50 MiB por archivo por Supabase Free**; cap consultado desde el bucket y validado antes de subir. Modelo preparado a 2 GiB tras ampliar plan/límite, sin contratarlo en esta fase.

25 pruebas Social, SQL transaccional y API real con dos workspaces temporales verifican subida, orden, permisos y limpieza. MP4 12 MiB y MOV pasan; 64 MiB rechazado por el plan, informado. Cron verificó 4 borrados con HTTP 200. Navegador real verificó carrusel/portadas privadas. Persisten solo los cuatro fallos globales previamente documentados de flows. Detalles, límites y validación: `SOCIAL_MEDIA_PHASE1.md`. Siguiente fase: conexión oficial Instagram; originales ya identificados y accesibles temporalmente desde backend.

## Social — flujo editorial Fase 2, 2026-10-30

Editor ampliado sin sustituir multimedia: siete estados manuales (draft = Preparando), canal extensible, Carrusel, fecha/hora, notas y aprobación independiente. Calendario compacto con hora/tipo/proyecto/título/pill y filtros de estado combinables con proyecto. Contenido sin fecha disponible en Gestor. Programado/Publicado no ejecutan publicación y no escriben published_at.

Aplicada `20261030004429_social_workflow_phase2`: dos columnas en kw_content_items y ampliación SECURITY INVOKER de la RPC atómica. RLS, bucket, rutas, outbox y worker intactos; límite 50 MiB conservado. Tipos Social sincronizados. Payloads de Fase 1 preservan campos nuevos.

37 tests Social y SQL de Fase 1/Fase 2 pasan. Suite 58/62: solo cuatro fallos preexistentes de flows. Build/TypeScript y navegador real (crear/editar, carrusel privado, vídeo placeholder, filtros y móvil 390×844) verificados. Detalles: SOCIAL_WORKFLOW_PHASE2.md. No avanzar a Meta sin nueva petición; reemplaza el siguiente paso sugerido en Fase 1.

## Social — integración Drive en rama de desarrollo, 2026-11-08
OAuth por proyecto con PKCE y refresh cifrado, selector de raíz e importación de imágenes/vídeos al Media Manager. Callback local registrado. Migración y funciones pendientes de despliegue. Falta probar el consentimiento y el guardado reales con el secreto renovado y un backend aislado. Ver SOCIAL_GOOGLE_DRIVE_IMPLEMENTATION.md.

## Social — preparación de producción, 2026-11-09
Destino confirmado: workspace.karmawebs.com. Migración social_drive_metadata aplicada y tres funciones social-drive desplegadas en wrkoskqfjuefgrwhymqu. Secretos de producción configurados. Compilación, 66 pruebas frontend y escenario Deno correctos. Pendiente verificar un borrador real con imagen y vídeo tras el consentimiento de Google.

## Social · etapa 2.1
Registro de cuentas separado de Drive, por proyecto y plataforma. El resumen y el diálogo de proyecto leen metadatos administrativos con RLS. Instagram queda preparado para la etapa 2.2. Facebook y TikTok figuran como próximos. Las credenciales admiten cifrado AES-GCM con versión de clave y renovación por revisión. La futura función de servidor deberá cargar la clave de 256 bits desde secretos y comprobar proyecto y rol antes de usar service_role. No hay claves ni autorizaciones de plataformas en esta etapa. Rollback para el registro vacío en supabase/rollback/social_platform_connections.sql.

## Social · Instagram Unified Login
Conector para la configuración de Meta 2271522993798663. Usa un SUAT, identifica el negocio y la cuenta profesional asignada y cifra la credencial en servidor. Ante caducidad o revocación permite comprobar y volver a autorizar. El consentimiento incluye instagram_manage_messages obligatorio en Meta; Workspace no utiliza la API de mensajes. Prueba real pendiente de autorización de @karma.webs.

Instagram 4.3 adds explicit confirmation in the Social editor, server-side container processing, and independent delivery status in content and calendar. A durable dispatch fence prevents repeating an ambiguous media_publish. Cron only resumes already confirmed attempts. The first real publication requires approval in Workspace.

Unified Login IGUser does not expose account_type. Stories are gated on verified Business metadata in the server-managed connection. The owner verified @karma.webs as Creator. Stories are disabled for this account.

Social 4.4 derives a single delivery state from confirmed attempts. Old editorial dates remain planning data. Scheduling, validated edits and rescheduling commit atomically. The minute worker claims only confirmed due attempts and resumes the existing Instagram publisher. UTC instants retain the selected occurrence at a daylight-saving overlap. Issue #9 remains open for 3:4 media; originals can be saved for manual use.

## Karma móvil — 2026-11-16

Vista exclusiva de `/karma/home` hasta 760 px: tema oscuro local al shell, logo y
menú existente, tareas primero, creación rápida en tarjeta, archivo y tres accesos
en dos columnas. Se ocultan solo en móvil los placeholders y las acciones del archivo;
los títulos abren el editor completo con descripción, checklist y adjuntos. Recuperar
una tarea completada está disponible en el editor móvil. Escritorio conserva sus
columnas, controles y tema claro. Sin backend, migraciones ni nuevas dependencias.

KarmaQuickTask reutiliza saveRow/kw_tasks y defaults; bloqueo síncrono de doble envío,
limpieza al guardar y conservación del título ante error. Modales adaptados a viewport
y safe areas; campo en flujo normal para el teclado. 99 tests frontend pasan (4 nuevos);
build y TypeScript pasan. Navegador con backend sintético: 375/430 sin overflow,
Enter, archivo, editor con adjunto existente, tres accesos y navegación verificados;
escritorio 1440 conserva tema claro, dos columnas y creación rápida oculta. Social
no hereda el tema. No se escribieron datos reales. Pendiente comprobación física en
Safari/iPhone con teclado y subida/descarga real de archivos; no se afirma cubierta.

## Social — usuarios por proyecto e invitaciones, 2026-11-17

Tarjeta Usuarios en lugar de Información, modal con contexto fijo, alta, contacto, estado y reenvío. Reutiliza portal `/portal`, identidades exclusivas y tablas existentes. Nuevas identidades Auth con alias independiente del correo de contacto, contraseña aleatoria de servidor y enlace de un uso para elegir contraseña. SMTP Sered TLS 465 con remitente notificaciones@karmawebs.com y Reply-To info@karmawebs.com; secreto y habilitación pendientes. No se envían contraseñas ni se activan automatizaciones adicionales.

Aplicada `20261117163813_social_portal_invitations`: estado/idempotencia de invitaciones, vínculo inmutable y RPC service_role con comprobación de sesión administrativa viva. Registro público desactivado confirmado; dos accesos existentes conservados. Backend social-portal-admin desplegado. 102 tests frontend, build, SQL desechable, cinco pruebas Edge y Auth local real (alta, repetición, invitación, caducidad, login/logout, aislamiento/desactivación) pasan. SMTP real no probado: falta PORTAL_SMTP_PASSWORD y habilitar PORTAL_SMTP_ENABLED tras verificar entrega. SPF y DKIM publicados; DMARC ausente. Ver SOCIAL_PORTAL_USERS.md.
Modal Usuarios revisado con navegador a 1440/375/320 px, sin overflow; portal existente también a 768 px. Cambio de 320 px limitado al wrap de cabeceras Social.

## Portal Social — SMTP y móvil, 2026-11-17

Avisos new/modified/scheduled/published/reply unificados con SMTP Sered y la plantilla corporativa vigente; bienvenida/invitaciones intactas. Outbox y cron reutilizados. Migración aplicada `20261117184008_social_portal_smtp_queue`: aceptación y códigos seguros, detección de entrega interrumpida, timeout HTTP 60 s. Claim y barrera previa a SMTP evitan duplicados; fallos transitorios seguros reintentan hasta cinco veces, entregas ambiguas quedan unknown sin reenvío automático. Sin replay de mensajes históricos. Título/fecha visibles notifican; notas internas y guardados sin cambios no. Función social-client-portal desplegada.

Preferencias con botones accesibles, cabecera móvil centrada y directorio compacto con mes, created_at descendente, sin fecha y bloques de 12. Calendario, reuniones, accesos y RLS conservados. Build, 106 pruebas frontend, seis Deno y SQL desechable pasan. Chrome 1440/390/320 y WebKit/iPhone emulado 390/320 verificados. Falta comprobación física en iPhone. Detalles y evidencia SMTP en SOCIAL_PORTAL_NOTIFICATIONS.md.
SMTP real confirmado: cinco tipos recibidos una vez en INBOX del buzón interno, todos tries=1. La respuesta salió mediante cron normal (18:50 UTC). Preferencias persistentes, opt-out y ausencia de correo por notas internas verificados con sesión real. Fixtures eliminados; sin mensajes de prueba a clientes ni publicaciones reales. No quedan secretos SMTP pendientes.

## Editor enriquecido y enlaces — 2026-11-23

Editor/visor únicos en `src/components/rich-text`, integrados en Core, diario e
historial editable, biblioteca y notas internas Social, alta Care y contactos
Karma. Formato básico, URLs automáticas, enlaces personalizados, Cmd/Ctrl+K y barra
compacta responsive. Sanitización por lista permitida, apertura segura y marca
versionada dentro de TEXT; los valores heredados sin editar se conservan exactos.
Sin migraciones, cambios RLS ni escrituras masivas. Copy Instagram, comentarios de
portal, notas cifradas y mensajes técnicos conservan sus contratos; excepciones en
RICH_TEXT.md. Visores del portal enlazan URLs sin cambiar el almacenamiento.

Build/TypeScript y 121 pruebas frontend pasan. Chrome con fixture local; escritorio/tablet/
móvil 1440/768/390/320. Sin publicaciones, correos ni datos de prueba reales.
Pendiente prueba física de teclado iOS. Despliegue mediante main/Cloudflare.
Publicado commit funcional `a5ba86b` en main. Cloudflare activo:
`b318746b-60b5-4dac-8dbb-dab6b866065d`; HTML y bundle App público coinciden
byte a byte/SHA-256 con el build local verificado. Formato: los mismos 55 archivos
preexistentes fallan el check global (contrastado contra el commit anterior);
archivos nuevos pasan Prettier. Árbol limpio al finalizar implementación.

## Social — sincronización Instagram y calendario, 2026-11-23

Importación oficial global por conexión, cola independiente con leases/cursor, cron,
backoff y reautorización. Histórico al conectar; consulta reciente cada 30 min y
refresco completo diario. IDs oficiales por cliente, reconciliación con publicaciones
locales; se difieren medios nuevos si existe un envío ambiguo sin ID oficial.
Caché privada instagram-media (máximo 50 MiB/archivo), nombres deterministas,
conservación del histórico y fallback remoto cuando Meta no permite descargar.
Sin notificaciones de alta por importación histórica. Credenciales existentes intactas.

Ficha publicada de consulta, miniaturas/origen y sincronización manual por proyecto.
Arrastre fecha-only con RPC atómica sobre el mismo trabajo, control de revisión,
bloqueo de publicados/en curso, validación futura y conservación de hora/contenido.
Móvil conserva selector de fecha del editor. Tres migraciones aplicadas y Edge
social-instagram-sync desplegada en wrkoskqfjuefgrwhymqu; backend antiguo intacto.

Verificación inicial real: RIBSFUNDE 6/6, segunda pasada 6 sin duplicados, 10 archivos
privados (6 portadas + 4 del carrusel); Sidrería 12, Karmawebs 10. Garden Nails
histórico paginado en curso. SQL transaccional con rollback verifica importación,
reconciliación local, bloqueo, reprogramación, conflictos, pasado y no miembros.
127 tests frontend pasan; build y Cloudflare (34f9c04) pasan. Sesión real:
seis fichas con imágenes/copy/enlace; arrastre borrador 26→28 a las 19:00 y recarga,
selector móvil 28→29 a las 19:00 verificados. Borrador retirado; ningún envío real.
Garden Nails: 175 medios importados, histórico todavía paginado sin errores.
Detalles y límites en SOCIAL_INSTAGRAM_CALENDAR.md.

## Workspace — orden manual de tareas, 2026-11-26

El Core reutiliza `kw_tasks.sort_order` (ascendente; empate por creación descendente e ID), sin migraciones. El agarre funciona en listas de proyecto Work/Social/Care/Karma, tareas sueltas Work y archivo Karma, con puntero/táctil y flechas del teclado. Se mantienen filtros y estados; las escrituras afectan únicamente al orden y respetan workspace, app y revisión. Si falla una parte del guardado se avisa y se recarga desde servidor.

Compilación y 140 pruebas frontend correctas, incluyendo arrastre simulado, persistencia en fixtures, filtros y Karma móvil. Pendiente comprobación autenticada en producción y dispositivo físico; el conector Supabase activo corresponde a otro proyecto.
