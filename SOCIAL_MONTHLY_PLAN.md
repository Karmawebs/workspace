# Social · Plan mensual

En la ficha de cada proyecto Social, **Plan mensual** abre dos vistas del mismo borrador: feed de tres columnas a la izquierda y calendario mensual a la derecha (apilados en móvil). El cupo mensual es de 1 a 36; con 12 piezas hay cuatro filas. Desde una casilla o un día se puede añadir un post, carrusel, reel o historia indicando título y fecha. Arrastrar en el feed cambia solo la casilla; en el calendario cambia solo el día dentro del mes. Para pantalla táctil o teclado, se puede cambiar la fecha en la ficha y mover una posición con las flechas de esa ficha.

Al pie se genera una lista por pieza con cuatro pasos marcables y un filtro de pendientes. Todo es interno. No hay conversión automática a publicaciones ni comunicación con Meta, Drive, correo, el portal o el programador existente.

## Datos y permisos

Una fila por proyecto Social y mes en `kw_social_monthly_plans`. La interfaz guarda la versión completa del plan; el servidor deniega escrituras sobre una versión desactualizada y valida fechas, límites, slots y valores. Solo propietarios y administradores del Workspace tienen acceso. Los proyectos archivados están en modo lectura. La membresía genérica del proyecto no concede acceso al plan; sus permisos existentes no se modifican. La tabla no concede permisos directos a roles cliente: solo dos funciones autenticadas, con comprobación explícita de Workspace y proyecto Social. La migración no toca tablas ni colas de publicaciones.

## Verificar

- `npm test`: suite completa, pruebas de mes, posiciones y flujo de creación desde ambas vistas. El mock de CRM de flujos compartidos se adaptó al endpoint usado ya en main; no se modificó el CRM real.
- `npm run build` con las variables de Workspace; en local solo usa la clave pública y comprueba Auth settings.
- `npm run dev:ui` y `node tests/browser/social-monthly-plan.mjs` con `playwright-core` y Chrome disponibles. Usa el proyecto ficticio de la vista de pruebas, no clientes reales. Comprueba los dos arrastres, recarga, checklist y móvil.
- En PostgreSQL **aislado**, ejecutar en una misma sesión `social_monthly_plan_fixture.sql`, la migración `*_social_monthly_plans.sql` y `social_monthly_plan_assertions.sql`. Comprueba aislamiento por proyecto, mes y Workspace, versiones, validación y permisos; todo se revierte. No ejecutar esas fixtures en producción.

Si hubiera que retirar el cambio, revertir el frontend y desplegar de nuevo. No borrar la tabla: conservar los planes guardados para restaurar el acceso más adelante.
