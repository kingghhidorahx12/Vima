# Acceso Android con Google

Implementación local para sustituir temporalmente la verificación por SMS.
La versión instalada 0.0.2 carece de Credential Manager. La versión de producto
0.0.3 exige un APK firmado con el mismo certificado. Instalar como actualización
para conservar SecureStore, preferencias y lugares guardados en el dispositivo.

## Preparación y corte

1. En el mismo proyecto Google Auth Platform de Vima crear o verificar un
   cliente Android para `com.kingghhidorahx12.vima` con el SHA-1 del certificado
   del APK distribuido y un cliente Web para la audiencia del servidor.
   La huella del APK original es `F4:93:89:CF:FE:BB:61:01:B0:0A:0B:E2:29:2D:5D:1A:6A:BF:57:D1`.
   Si la distribución cambia a Play App Signing registrar también su certificado.
   Si el proyecto está en pruebas, incluir las cuentas de prueba autorizadas.
2. Preparar únicamente el cambio de acceso sobre la base publicada, sin incluir
   funciones de viaje pendientes. Confirmar paquete, firma, runtime y HTTPS de
   Railway. No publicar el módulo por OTA a un cliente sin la dependencia nativa.
3. Antes del corte comprobar el único escritor y el volumen, respaldar el estado
   vigente y verificar en copia aislada que se conserva el identificador original.
   El Gateway requiere `VIMA_PRODUCT_AUTH_PROVIDER=google`,
   `VIMA_GOOGLE_ANDROID_CLIENT_ID` y `VIMA_GOOGLE_WEB_CLIENT_ID`.
   El secreto de identidad `VIMA_PRODUCT_AUTH_SECRET` debe permanecer idéntico.
   Se usan los identificadores públicos de los clientes OAuth. El servidor verifica
   firmas mediante las claves públicas de Google.
4. Para la primera vinculación, configurar privadamente
   `VIMA_GOOGLE_LINK_ACCOUNT_ID` y `VIMA_GOOGLE_LINK_EMAIL` con el UUID existente y
   el Gmail autorizado para ese perfil. Si el UUID falta, es desconocido o quedan
   más cuentas telefónicas sin asignar, el arranque en modo Google se bloquea.
   Nunca deducir el UUID a partir del nombre o de la primera fila del directorio.
5. Tras la primera entrada verificar la continuidad del UUID, perfil, historial
   y sesiones. Quitar las dos variables de vinculación juntas cuando el perfil ya
   tenga su asociación. Comprobar reapertura y cierre de sesión. El resto de
   cuentas se crea solo con capacidad Passenger y nombre obligatorio.

## Contrato y conservación de datos

- El selector de Android obtiene un ID token para un desafío aleatorio de un
  solo uso de tres minutos mediante `POST /v1/auth/google/start`. El servidor
  valida en `POST /v1/auth/google/verify` firma, emisor, audiencia, cliente
  presentador si se informa, vigencia, desafío y sujeto. Un reinicio invalida
  desafíos en curso. Cancelar el selector no crea una sesión.
- La vinculación inicial del perfil reservado exige Gmail verificado por Google.
  Después se identifica al titular por un HMAC del identificador estable `sub`.
  El proveedor móvil no decide UUID ni capacidades. No guardar el ID token ni
  el correo en registros de usuario. La sesión persistente sigue siendo de Vima.
- Los registros conservan su `phoneHash` histórico. Una cuenta nueva de Google
  no usa un número inventado. Las autorizaciones de registro se consumen una vez
  mediante `POST /v1/auth/register`. El modo Google rechaza OTP y registros
  pendientes de SMS. Se conservan refresh, cierre, autorización y restauración.
- Antes de la primera escritura con identidad Google es posible revertir al
  proveedor anterior con el respaldo verificado y sin perder escrituras nuevas.
  Tras incorporar identidades Google conservar el lector compatible. Regresar
  a un binario antiguo o restaurar una copia antigua podría perder los accesos
  nuevos. El servicio conserva el directorio del escritor de Railway.
- Pendiente validar la firma real, consentimiento, cancelación, Internet
  intermitente, sesión expirada y dos identidades distintas en Android.
  iPhone y una posible aplicación web progresiva quedan fuera de este cambio.
