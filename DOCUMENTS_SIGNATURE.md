# Documentos y firma de Karma

Destino: https://workspace.karmawebs.com/#/karma/documents. Portal privado del cliente: `/firma#<token>`. Backend exclusivo Workspace `wrkoskqfjuefgrwhymqu`; no cambios al proyecto Money/legacy.

## Plantilla y uso

Única plantilla: contrato de mantenimiento definitivo aportado por Dani el 1 de diciembre de 2026. `supabase/functions/documents/templates/maintenance.json` conserva exactamente los 58 bloques contractuales y la huella SHA-256 del DOCX original. Las 16 cláusulas no se reescriben. La ficha interna no se incluye en el PDF. Las variables de firma/fecha remiten al registro que se adjunta al original aceptado, sin alterar sus páginas.

1. Crear personalmente el cliente en el CRM de Workspace, si todavía no existe.
2. Abrir **Karma → Documentos → Nuevo documento** y seleccionarlo. Se recuperan razón social, domicilio, NIF, correo y contacto del mismo `kw_clients`.
3. Completar los datos fiscales de Karma y guardarlos como predeterminados una vez. Elegir Básico, Pro o Karma Care; revisar los servicios, fechas, horas y precio. Care no hereda importes de otros planes.
4. Resolver todos los campos, incluidos forma de pago, canal formal, condiciones particulares y pacto de jurisdicción cuando proceda. El motor no inventa esos acuerdos ni modifica las cláusulas para eliminarlos.
5. Guardar borrador, previsualizar y generar el PDF definitivo. A partir de ese momento, cualquier cambio exige una nueva versión.
6. Enviar para firma o copiar el enlace. Un nuevo enlace/reenvío revoca el anterior.
7. Abrir el enlace como cliente, revisar el contrato, recibir/verificar el código, declarar el nombre, dibujar la firma y aceptar expresamente.
8. Desde la ficha en Workspace, firmar como representante de Karma. Ambas partes pueden firmar en cualquier orden.
9. Al completar las firmas se genera automáticamente el PDF definitivo y se encola la entrega a ambas partes. Puede descargarse desde la ficha/portal. Si el procesamiento inmediato se interrumpe, el trabajador vuelve a intentarlo.

## Infraestructura y permisos

Tablas nuevas: `kw_documents`, `kw_document_links`, `kw_document_events`, `kw_document_mail`, `kw_document_settings`. RLS habilitado, sin grants de acceso directo a anon/authenticated. Las operaciones pasan por la Edge Function `documents`; administración limitada a owner/admin, con `getUser` y comprobación de sesión viva y membresía en el servidor. No se concede acceso directo a tablas de Auth.

Bucket `documents` privado, sin políticas cliente. Original y final se guardan en rutas distintas, únicas y sin upsert. Se comprueba SHA-256 antes de entregar cada PDF. Los documentos publicados no permiten cambiar su contenido; los firmados rechazan actualización/borrado. Las firmas y evidencias no pueden quitarse desde la aplicación. Una nueva versión mantiene el histórico y revoca accesos anteriores.

Tokens aleatorios de 256 bits, solo su hash en la tabla de enlaces. Caducidad: 30 días. OTP: seis dígitos, 10 minutos, cinco intentos, al menos 60 segundos entre solicitudes y diez solicitudes por enlace. Sesión de verificación: 20 minutos y consumida al firmar. El token se transporta en el fragmento de la URL; no se incluye en la ruta HTTP ni en enlaces externos. El portal aplica no-referrer y no carga proveedores externos.

Evidencias: identidad declarada, correo, método de verificación, consentimiento, fecha de servidor, IP indicada por la pasarela y agente de usuario, hash aceptado y final. Cadena SHA-256 por documento; actualizaciones/borrados de evidencias prohibidos. Exportación JSON completa y últimas 300 entradas visibles en la ficha. Las IP son metadatos de la pasarela, no prueba autónoma de identidad.

La firma es un registro de aceptación con verificación de correo/sesión, no una firma cualificada ni una identificación personal acreditada por el correo. No incluye sellado de tiempo cualificado ni certificado PAdES. La protección se aplica mediante controles de aplicación/base de datos; no se presenta como almacenamiento WORM certificado. No hay purga automática de contratos firmados o evidencias: cualquier política de conservación/eliminación deberá aplicarse mediante un procedimiento administrativo explícito.

## Correo

SMTP TLS 465, `mail.karmawebs.com`, autenticación exclusivamente como `info@karmawebs.com`, secreto `DOCUMENTS_SMTP_PASSWORD`. From: `Karma <info@karmawebs.com>`, Reply-To: `info@karmawebs.com`. No se modifica la función, contraseña, remitente ni cola de Social.

Plantillas: solicitud, código, recordatorio, reenvío, confirmación y entrega final (PDF adjunto). Cola persistente con barrera anterior al envío; las entregas SMTP ambiguas quedan `unknown` y nunca se repiten automáticamente. Consultar el historial antes de reenviar. Una copia final puede reenviarse explícitamente desde el documento firmado.

Cron `kw-document-delivery`, cada minuto. El endpoint de entrega exige el ticket aleatorio de cada trabajo privado; reclamar un trabajo es atómico. La generación final admite recuperación y no sobrescribe un PDF ya registrado. Los códigos de correo almacenados en la cola se eliminan al enviar o a los diez minutos.

Se verificó en producción la autenticación SMTP con la credencial configurada por Dani, sin enviar un mensaje. Las filas `smtp_check` de la cola son diagnósticos de autenticación sin destinatario efectivo, no envíos de correo.

## Verificación y límites

177 pruebas frontend, dos pruebas Deno (sustitución literal y PDF/firma), comprobación de tipos Edge y build. SQL local desechable verifica permisos, sesiones revocadas, concurrencia, inmutabilidad, revocación, límites OTP, consentimiento y hash obligatorios, firmas duplicadas, finalización/cola y cadena de evidencias. Datos ficticios solo en entorno local y transacciones revertidas. Comparación automática de los 58 bloques contra el DOCX original. PDF de cinco páginas revisado visualmente; apéndice de firma separado.

Revisión visual local de biblioteca, formulario y portal móvil de 390 px, sin desbordamiento horizontal. La recepción real, firma táctil en dispositivos físicos y recorrido completo de producción quedan para la fase 3 de Dani. No se crearon clientes, contratos ni firmas de prueba en producción; no se enviaron correos a clientes.

## Despliegue y reversión

Migraciones aplicadas: `20261201150805_document_signature_engine` y `20261201151801_document_template_signers`. El registro de plantillas y sus campos, bloques y firmantes es independiente de las operaciones transaccionales. Los roles soportados en esta primera versión son cliente y representante de Karma, seleccionables por plantilla; mantenimiento requiere ambos. Solo está habilitada la plantilla de mantenimiento.

Punto de retorno frontend previo: `575ccf0`. El rollback operativo está en `supabase/rollback/documents.sql`: detener el cron, revocar las dos RPC nuevas y deshabilitar la función `documents`; conservar tablas, bucket y todas las evidencias. No ejecutar DROP ni resetear Supabase. Reponer el frontend anterior no altera Work, Social, Care, Network o Money.

Publicación verificada: PR #31, commit de main `2894355fdac929c3166b888f088d233935915a22`. Cloudflare build `0d1cf457-5cb1-43a7-bcdf-0aafed200016` correcto. HTML y archivos App, SigningPortal, documents e index servidos por el dominio contrastados byte a byte con el build local. Edge `documents` versión 5 activa. Comprobaciones públicas deniegan las seis acciones anónimas probadas, las cinco tablas privadas y la RPC de escritura. Sin nuevos avisos de seguridad del módulo salvo el INFO esperado por RLS sin políticas cliente (acceso exclusivamente desde servidor).


### Corrección de guardado de firma — 2026-12-01

Edge `documents` versión 6 activa. La exportación CommonJS de `@pdf-lib/upng` envolvía el decodificador en `default`, provocando `UPNG.decode is not a function` antes de persistir la firma. Se resuelve el módulo en ambos formatos y se mantiene la validación del PNG y del trazo. Cuatro regresiones verifican el paquete real con un trazo sintético, lienzos transparentes/blancos, imágenes malformadas, dimensiones excesivas y formatos de exportación. Las seis pruebas Deno (incluidas las dos de PDF) y la comprobación de tipos pasan. Sin modificar documentos, evidencias ni firmas existentes; recorrido real pendiente de reintento por Dani.


### Datos y firma predeterminados de Karma — 2026-12-01

La biblioteca incluye «Configurar datos y firma de Karma»: razón social, NIF, domicilio, representante, localidad, forma de pago, canal formal y jurisdicción. Los valores rellenan nuevos borradores; no reescriben documentos existentes. La firma reutilizable se guarda separada en `kw_document_settings.reusable_signature`, inaccesible directamente a anon/authenticated, mediante RPC invoker reservada al servidor y sesión viva de owner/admin. El usuario dibuja y autoriza expresamente su aplicación a nuevos documentos publicados desde este Workspace; se conserva autor, correo, fecha, texto y metadatos de autorización. Puede sustituirse o desactivarse. No se ha configurado ni autorizado ninguna firma en nombre de Dani.

Al crear el primer enlace de un documento en borrador, la misma transacción bloquea la configuración y copia la firma, registra su hash aceptado y evidencia `signed_karma`, y publica el enlace. Comprueba que el representante coincida y que quien autorizó siga siendo owner/admin. Reenvíos no duplican ni reemplazan firmas y no firman retroactivamente documentos ya publicados. La aceptación del cliente genera la copia final mediante la cola existente. El PDF original almacenado y su hash se conservan; las descargas previas a la finalización añaden las firmas registradas sobre ese original, identificando explícitamente la autorización reutilizable.

Migración `20261201164838_document_karma_profile`, Edge v7. Verificados permisos y RLS de producción mediante consultas sin escrituras de datos. Siete pruebas UI documentales, siete Deno, regresiones SQL previas y nuevas en PostgreSQL desechable (rollback), build y revisión visual del panel con fixtures. Las pruebas nuevas cubren consentimiento, sesión, predeterminados, atomicidad, no duplicación, conservación tras sustitución/desactivación, representante incorrecto y finalización tras firma cliente.
