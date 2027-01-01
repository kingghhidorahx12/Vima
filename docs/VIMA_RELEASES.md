# Vima · Publicaciones

## 31 diciembre 2026 · Soporte de viajes y pagos

- Gateway Railway `aec6100a-38d3-429c-9bba-d9fc267766a6` en SUCCESS. `/ready` correcto, consulta anónima de reportes rechazada y bandeja ausente de la API pública.
- OTA Android `01a2cc64-ba43-7549-8413-36ea22245864` en `product-access-preview`, runtime 0.0.5. SHA-256 servido coincide con Hermes local `528eff6ec825803428d0e5d4cae5a5b925cd5aebbb309aed8ff5a79d101dade5`.
- 572 pruebas aprobadas. Se repitieron las pruebas focalizadas de autoridad, revisión de correcciones y reporte desde Pagos. El procedimiento de la bandeja privada está en [Soporte del piloto](SOPORTE_PILOTO.md).
## 31 diciembre 2026 · Perfil y revisión vehicular

- Foto del piloto en Gateway Railway `7ea9cefa-20da-4b65-80f7-c652ec952edf`, con autorización del titular. SUCCESS, `/ready` correcto, consulta anónima 401 y Cache-Control no-store. Pruebas Driver 14/14, incluida entrega al titular con archivo de prueba. Falta comprobar la visualización en el teléfono. Se mantiene la OTA del bloque.
- Gateway Railway ad1b6a43-d450-44c0-afd4-a5965d4b9847 en SUCCESS. /ready correcto y consulta anónima de foto rechazada con 401. Paquete de Gateway sin fotografías ni datos locales.
- OTA Android 01a2cbf7-9282-75a7-b7fd-4bf2a53ffe5e en product-access-preview, runtime 0.0.5. SHA-256 servido coincide con Hermes local ca3a4cca5b63ab877a0b88e15e25a09047bbbac96761d007b6b04fb808ff6f99.
- 572 pruebas de la suite y 28 focales aprobadas. Validar en Android el guardado del nombre, el folio de corrección y la recuperación al reabrir Cuenta Driver.


## 30 diciembre 2026 · Android 0.0.5 (4)

- APK interno de 82b8255, Expo 5276d8de-9e7f-4ba5-a0c9-ac314b94bf2e, product-access-preview. Instalar encima de la versión anterior en ambos Android. No hubo OTA para este APK.
- Gateway d65e594, Railway 7e16c251-21f5-4162-8002-cf68c4ee3a70, disponible. FCM validado sin entrega real. Registro anónimo rechazado con 401. Sin cambios del login.
- Suite 564/564 antes del cambio de arte. Después, 11/11 de vehículo y horizonte. Comprobar en dispositivo las dos rutas al recibir una oferta, vista durante el PIN, Mustang en modo normal y transparencia sin cruces entre las montañas. Activar avisos desde la cuenta en cada teléfono y verificar recepción con Vima en segundo plano.

## 30 diciembre 2026 · Seguimiento privado

- Git 66c02a3. Railway 9a56fe7f-9e85-405e-b627-15c2194b0d8a. Se verificaron disponibilidad, página del enlace y rechazo 410 de enlaces inválidos. El respaldo ampliado se comprobó mediante recuperación aislada.
- Android 0.0.4 en product-access-preview, entorno production. OTA 01a2c788-0c4c-7ef5-a4dc-df266ee06980, grupo e0c45c30-42a0-45ee-83db-a4e973c36dc2. SHA-256 servido y verificado `3db73a61d719f721b621239c2c5cecb886e599269b802ff5b01a601ab6b1044a`.
- El pasajero puede compartir la posición aproximada desde Seguridad después del PIN. Caduca en 15 minutos como máximo. Pendiente de validación en teléfonos.

## 30 diciembre 2026 · Cobro y seguridad del conductor

- Código 32d93d6. Android 0.0.4 en product-access-preview con environment production. OTA 01a2c709-8636-71f0-8149-e764db575041, grupo 7b0c62d8-b0f0-4e56-8f29-537c47188934.
- SHA-256 verificado en exportación Hermes, manifiesto y descarga de Expo `a9e6f9f27792deda2696012942ac7ae69e0d50d87f537657835ad190c9cbafed`. La versión anterior 01a2c608 estaba activa antes del envío. Solo se publicó el cliente Android.
- En dos teléfonos comprobar recepción, contador al llegar, Seguridad con mapa ampliado y confirmación de efectivo o incidencia con un único recibo tras reconectar. No hay APK nuevo. Gateway, informe privado y respaldo ampliado permanecen sin desplegar. La base real no se modificó.

## 30 diciembre 2026 · Bloques 3, 4 y 5

- Código 0bec38c. Android 0.0.4 en product-access-preview, environment production. OTA 01a2c608-f057-7db2-89f5-936784e2502c, grupo 61e18a49-90d8-4150-80f2-c785cbe0ba34.
- SHA-256 idéntico en exportación Hermes, manifiesto y descarga de Expo `8aa2b6cade55bfe1b8c9c2b611782cf507d739c4d4a2dc8ec3e7ea49341916a3`.
- 552/552 pruebas. TypeScript, lint, worklets, splash, aislamiento Android e iOS y configuración de API y tráfico verificados. Sin despliegue de Gateway ni APK. Pendientes recepción física, voz y cámara en ambos tramos, panel plegable, revisión de lugares y resumen de efectivo.

## Base anterior
- Base Android 0.0.4, canal product-access-preview. Gateway anterior 2da82bcb-a8e6-4dca-bcb4-fb8d891a949d.
- Las referencias de publicación se registran después de verificar el destino. Validación física de navegación pendiente.

## 28 diciembre 2026 · Navegación, primer avance
- Gateway 7a444ae8-6882-4d79-bc99-4adfa85b4379 SUCCESS, /ready HTTP 200. Solo cambia la vista de oferta y asignación.
- OTA Android 0.0.4 product-access-preview 01a2bb73-dc21-762e-a291-d449bd5cd392, grupo ace39651-966d-436b-a557-f81f368f35c7.
- SHA-256 servido coincide con Hermes local fd1f88ef1d34833556ed0fe0fdf6bb91b9b1407c54676ff7f5dd28e5470f2e81.
- Suite inicial 497/500. GPS 2/2 tras actualizar los dobles de ubicación. Mapas 43/44 tras fijar beforeId y conservar el marcador. El test de orden JSX de Driver se sustituyó por la comprobación del orden nativo y su archivo pasó 9/9. Sin corrida completa posterior. TypeScript, lint, splash, worklets y aislamiento Android aprobados.
- Pendiente validación en dos Android. No se generó APK.

## Interfaz · Android 0.0.4
OTA product-access-preview 01a2bc97-248d-72f5-9fa0-91525bbb0654. Grupo 3be57528-839a-43b3-901b-af9492d93c4c. 25 recursos nuevos. SHA-256 verificado 0f52064ac420e4ae693df075fc223f035e75f2c5b0032cfd86fcec34d40aae00. Sin cambio de Gateway o APK. Pendiente prueba física.

## Guía Driver · 0.0.4
Gateway 7525d158-0098-4516-a629-bccc0fc66e68 SUCCESS, ready 200. Android product-access-preview 01a2bca4-155e-7bc9-8cab-778fd837ec15, grupo e5548afe-8878-481b-95d8-9fe7dadcbdef. SHA-256 servido 3ac65ffc0b9f19b57b0872d43e181781ff803dfe7c3de57127b34175825dd569. 108/108 focales y 3/3 desvíos en repetición ampliada. Pendiente recorrido físico.

## Asistencia y seguridad · 0.0.4
Gateway 4d67fb05-b9f7-409a-aaf5-4975e342784d SUCCESS, ready 200. Android product-access-preview 01a2bd0f-b4a5-75b4-ab58-1929b2c12acf, grupo 959dc706-c1df-41ec-8ddf-554a7bdd92f6. SHA-256 servido f8f4b70a0b79ec3078b7a99bf3ce63402c0657121b50f04227e3956f42425a52. 216/216 focales, TypeScript, lint, worklets y aislamiento correctos. Pendiente recorrido físico. El contrato de pricing distribuido permite origin, destination y stops sin referenceOrigin independiente.

## Recogida y actividad · Android 0.0.4 · 28 diciembre
- Railway product-preview 734d9cd8-c507-4e66-84ac-6b8557c682f9 SUCCESS y /ready 200.
- Canal product-access-preview. Actualización 01a2bdaa-eaed-756c-9cb3-23f9acd9c467, grupo 29deac61-e935-441f-b053-3a8db585aa35. SHA-256 del paquete servido f19c3f97e57ac751507844293e0122f7611412d76fe4bd34fb6e21e4555c5996 verificado.
- 510/510 automatizadas. TypeScript, lint, worklets, splash, aislamiento y destino HTTPS en Hermes correctos. Sin APK nuevo. Pendiente recorrido real. Ver VIMA_PROGRESS.md para alcance y compatibilidad de las valoraciones.
