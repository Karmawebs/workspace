# CRM único de Karma

Money (`vjsmsekbsjngdtuxfbmu.public.clients`) es la fuente maestra. Workspace
(`wrkoskqfjuefgrwhymqu.public.kw_clients`) conserva sus IDs, relaciones y metadata
como proyección; no admite DML de usuarios. No se modifican facturas, versiones,
proyectos, documentos ni contratos. Los dos proyectos Supabase siguen separados.

## Escritura y permisos

`karma_crm_save` centraliza altas, cambios, archivo y restauración. Money lo llama
con su sesión, autorizado por la membresía activa existente `private.is_app_member`.
Workspace usa la Edge `crm`: valida JWT con `getUser`, membresía RLS y el workspace
configurado. Reutiliza `NETWORK_MONEY_KEY` y `NETWORK_MONEY_WORKSPACE` solo en servidor.
El ID maestro de una edición se obtiene del registro local autorizado, nunca del
cliente HTTP. Los clientes no se eliminan; se archivan.

Cada guardado bloquea el registro, exige `crm_revision` y rechaza versiones antiguas.
La clave UUID de petición se registra junto con actor y payload; un reintento idéntico
recupera el resultado. La asignación de códigos es serializada y tiene índice único.
Los navegadores antiguos deben recargar: sus escrituras directas quedan rechazadas.

## Sincronización

`karma_crm_snapshot` es solo para service_role. `karma_crm_project` aplica versiones
monótonas con upsert por `(workspace_id,legacy_client_id)`, conservando `id`,
`created_at` y `metadata`. No borra filas ni retrocede una versión por una respuesta
tardía. La lectura del CRM y los selectores de proyectos/documentos sincronizan
antes de devolver datos. Un fallo de conexión se muestra como error, no como una
lista vacía correcta. Cada minuto, `karma-crm-sync` reintenta toda la proyección,
incluidos cambios originados en Money. El token del scheduler permanece en Vault;
la función solo compara su validez. El listado Workspace refresca al recuperar foco
y cada minuto. El guardado responde después de proyectar; si Money confirmó y la
proyección falla, el mismo request ID permite reintentar sin duplicar la creación.

## Fichas y reconciliación

Código, nombre comercial, empresa, razón social, contacto, NIF/CIF, concepto de
facturación, email, teléfono, dirección, web, notas y estado. Empresa y razón social
son campos distintos del concepto de facturación. `crm_incomplete` indica que falta
nombre, NIF/CIF, email o dirección; es informativo, no impide guardar.

La recuperación inicial solo rellena campos vacíos con datos no vacíos del otro
origen. `crm_conflicts` conserva ambos valores discrepantes y su origen/fecha;
se consultan desde la ficha y no desaparecen al editar. Money conserva el valor
operativo en caso de discrepancia. Las copias completas previas quedan en tablas
privadas `private.crm_backup_20261202`, `private.crm_workspace_source_20261202`
y `kw_private.crm_backup_20261202`, sin acceso a los roles de aplicación.
El backup local está fuera de Git en `/private/tmp/karma-crm-backup-20261202`.

## Operación y recuperación

Comprobar el job `karma-crm-sync`, su respuesta HTTP y las versiones de la proyección.
Ante un fallo temporal de sincronización, mantener Money como escritor y reparar
el puente; el próximo ciclo converge. No habilitar escrituras locales ni restaurar
una base completa. Para revertir el despliegue habría que detener escrituras,
reconciliar primero todos los cambios posteriores y restaurar solo el CRM afectado.
Las copias previas no deben sobrescribir altas o cambios posteriores.

Las migraciones son del despliegue inicial, no un procedimiento de reset. El SQL
privado de reconciliación se conserva con el backup, fuera del repositorio para no
publicar datos personales. No contiene claves privadas.

## Validación de esta entrega

Compilaciones Workspace y Money correctas. Comprobación esencial de integridad
`Money2/tests/crm-integrity.mjs`: altas y reintentos, concurrencia, archivo/restauración,
permisos, denegación de escritura directa y proyección con IDs y metadata estables.
Deno verifica las funciones CRM y documentos. Despliegue publicado en main:
Money `c7759fb`, Workspace `b22e4ef`; Cloudflare correcto. HTML y bundles CRM de
`money.karmawebs.com` y `workspace.karmawebs.com` idénticos al build local.
Edge `crm` v3 y `documents` v10 ACTIVE. Peticiones sin sesión/token incorrecto
rechazadas con 401/403. Scheduler activo, respuestas 200 y 161 fichas proyectadas.
Recuperados los 23 valores complementarios de campos comunes (4 hacia Money,
19 hacia Workspace), más 8 valores de empresa antes exclusivos de Workspace.
Las 12 discrepancias siguen disponibles en ambas fichas. Ningún ID, vínculo ni
metadata local alterado. Hashes íntegros de facturas/versiones, documentos,
proyectos, contratos y demás tablas referenciadas respecto al backup.
Comprobación real de altas, reintento, archivo/restauración y bloqueo de DML bajo
rol authenticated en Money realizada en una transacción revertida; sin datos de
prueba persistentes. La revisión visual final del navegador no se completó por
fallo de la herramienta; publicación contrastada por HTTP y validación funcional
por API/SQL. No quedan despliegues pendientes.
