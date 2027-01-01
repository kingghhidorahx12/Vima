# Soporte en el piloto de Vima

En Passenger, abre un detalle de Viajes o Pagos y pulsa **Ayuda con este viaje** o **Ayuda con este pago**. En Cuenta Driver, abre **Ver mis cobros** y elige **Ayuda con este pago** en el recibo correspondiente. Cada parte crea y consulta su propio reporte. El folio que entrega Soporte es independiente del folio de una incidencia de efectivo.

El reporte contiene el folio del viaje, el identificador interno de la cuenta, su rol, el tema y hasta 500 caracteres escritos por la persona. El envío no adjunta rutas, muestras GPS, PIN, datos de pago ni datos de la otra parte. El Gateway valida que el viaje pertenezca a la cuenta y que el estado admita el reporte. Cada cuenta puede registrar un reporte por viaje y tema. Si una confirmación se pierde, enviar el mismo mensaje recupera el folio.

## Revisión interna

Desde el contenedor autorizado del Gateway, ejecutar `node scripts/driver-admin.cjs support-panel`. Este panel de terminal muestra reportes y correcciones de vehículo con su estado. El servidor de administración escucha por separado en loopback y el script usa la credencial privada del contenedor.

- Para marcar un reporte, enviar por stdin el JSON con `id`, `expectedStatus` y `status` a `node scripts/driver-admin.cjs support-review`.
- Para una corrección vehicular, usar `node scripts/driver-admin.cjs vehicle-review` con los mismos campos y `accountId`. Revisar el folio vigente antes de actuar.
- Los estados admitidos son `open`, `reviewing` y `resolved`. Una revisión simultánea puede requerir volver a consultar el panel. La app muestra el estado actualizado al volver a abrir el reporte o al pulsar **Actualizar estado**.

El reporte y el cambio de estado no modifican viaje, tarifas, liquidaciones, permiso Driver ni vehículo. La corrección vehicular sigue pasando por el flujo de autorización vigente.

## Datos y alcance

- Los reportes se guardan en `support-v1.json` del volumen del Gateway. Las correcciones siguen en `vehicle-corrections/`. Incluir ambos en el resguardo privado del operador. La réplica Supabase existente no incluye esos archivos.
- El registro del piloto admite hasta 2 000 reportes. Antes de ampliar, definir retención, exportación privada y procedimiento de atención. El folio y el estado sirven para seguimiento. El bloque no incluye chat, reembolso automático ni alertas al operador.
- No compartir la salida del panel en Git, capturas públicas o registros de diagnóstico. La revisión en Android requiere un viaje real del piloto para cotejar folio, rol y estado.
