# Piloto Driver con la cuenta Google existente

La rama `codex/vima-driver-pilot-p1` integra la autoridad y la pantalla D1–D3 sobre el checkout Google con V2, el comparador de rutas y la columna de controles. El flujo productivo conserva el identificador Google vinculado, SecureStore, el contexto por cuenta y los viajes. El APK Android conserva runtime `0.0.3` y el canal `product-access-preview`.

## Acceso y aprobación

- `/v1/auth/me` confirma la capacidad que habilita «Cambiar a modo conductor» en Perfil. El Gateway vuelve a verificarla al abrir Driver y en cada operación. «Cambiar a modo pasajero» requiere que no haya un viaje activo y confirma OFFLINE antes de navegar.
- El piloto usa `VIMA_DRIVER_PILOT_ACCOUNT_ID` con el UUID del perfil ya vinculado. Para habilitar el listener privado se requiere también `VIMA_DRIVER_ADMIN_SECRET`. El listener sigue vinculado sólo a `127.0.0.1`. La operación `approve` rechaza cualquier otra cuenta con 403. El UUID y el secreto se configuran privadamente en el servicio únicamente al preparar el alta.
- Validar el modelo, color y placas reales antes de enviar la aprobación privada. El payload se entrega por stdin al CLI de administración en el Gateway activo y conserva el mismo `operationId` al reintentar. El perfil de esa decisión es inmutable y Passenger ve las placas. Se usan placas simuladas en pruebas con datos temporales.
- Las cuentas nuevas siguen con capacidad Passenger. Los perfiles nuevos Driver muestran «Nuevo conductor · Sin valoraciones». Las valoraciones numéricas históricas siguen admitidas.

## Publicación y datos

1. Probar el cliente nuevo con una cuenta normal y conservar la URL de Railway, módulo Google Android, runtime y firma. Publicar la OTA Android solamente en `product-access-preview` cuando el bundle verificado sea compatible.
2. Comprobar que el servicio actual tiene una réplica, `/ready`, volumen `/data` y ningún viaje activo. Respaldar auth, matching y tarifas antes de desplegar el Gateway compatible. Preservar `VIMA_PRODUCT_AUTH_SECRET`, proveedor Google, `routeType=fast`, configuración de tarifas y el volumen.
3. Verificar `/ready`, el identificador del despliegue y el estado persistido con una sola réplica. No habilitar el listener ni aprobar todavía si falta completar el vehículo o verificar el cliente en los teléfonos.
4. Antes del alta, comprobar el ID OTA realmente instalado en Perfil en el Android Driver y el Android Passenger. El Gateway anterior no puede abrir el almacén tras el primer permiso Driver. El cliente anterior tampoco admite `rating: null` ni capacidades Driver. Una vez aprobada la cuenta, el rollback debe mantener un lector v2 que comprenda ambas capacidades y el historial administrativo.

El viaje real en Android queda pendiente. Para validarlo, una cuenta Passenger inicia sesión con Google y solicita un viaje. La cuenta piloto cambia de modo, confirma GPS, se conecta, acepta, llega, valida PIN, completa el trayecto y registra efectivo. Ambos teléfonos comprueban la asignación y la ubicación del vehículo. Al terminar, Driver vuelve a modo pasajero después de confirmar la desconexión.

## Alta operativa

El 26 de diciembre de 2026 se confirmó el vínculo Google de la cuenta piloto y se respaldaron autenticación, matching y tarifas en el volumen. Railway relanzó el mismo artefacto en el despliegue `60d8f052-a8e8-49fc-857c-7f9ea5fc432b` con los dos valores de administración privada. `/ready` respondió HTTP 200. El Gateway activo confirmó el Honda City 2020 azul marino con las placas reales proporcionadas por el titular. El almacén confirmó la aprobación auditada, un solo conductor aprobado y las 16 solicitudes previas. Sigue pendiente probar el botón de Perfil y completar el viaje en ambos teléfonos.
