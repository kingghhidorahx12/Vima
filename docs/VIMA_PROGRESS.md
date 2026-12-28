# Vima · Seguimiento
## 28 diciembre · Implementado en la ronda de navegación
- GPS de precisión alta con límite de espera, antigüedad máxima de muestra de 30 s y error horizontal declarado de hasta 50 m. Nuevo control antes de solicitar con GPS automático. Una nueva lectura exige revisar y volver a pulsar. No garantiza una dirección correcta.
- Selección por pin central en ambos campos y lectura del centro útil al asentarse el mapa. Aportaciones conservan su interacción propia.
- Oferta y asignación con resumen opcional de cotización. Sin coordenadas adicionales en el resumen. Confirmación de cancelación antes de PIN.
- Recorte visual monotónico durante seguimiento en tramos identificables. Radio de 20 m con rechazo si las candidatas difieren más de 55 m de avance. No afecta cobros. Reanudación automática tras 12 s de exploración en viaje.
- Aviso visual independiente del audio para giros reales próximos con movimiento compatible. Sin instrucciones fiables se omite. No incluye recálculo fuera de ruta ni navegación completa.
## Pendiente
- Comprobar en dos Android GPS frío e impreciso, pérdida de red, origen manual, visibilidad de todas las opciones, oferta larga, orden de capas, avance y giros con voz, fondo y retorno, cancelar, finalizar antes y en destino, recibos y efectivo.
- Revisar el resto del plan, especialmente el contrato de ajuste de 200 m en la rama de distribución, buscador, paneles, iconografía, desvíos y segunda entrega. No asumir que el código de otros checkouts se publicó.

La ronda de navegación anterior está publicada en 01a2bb73. Ver VIMA_RELEASES.md para evidencia y límites.

## Interfaz móvil · Controles, paneles y pines
140 pruebas de presentación, mapas, controles y flujo pasaron. TypeScript, lint, worklets y diff-check correctos. Pendiente comprobar Android físico a distintas densidades con gestos de zoom, teclado, áreas seguras, expansión de Opciones y PIN. No implica rediseño total de cuenta ni navegación por voz nueva.

## Guía Driver · Desvíos
- Se normalizan turnSharp, turnSlight y keep de ambos lados a las acciones compatibles con el APK previo. El nombre opcional de la calle procede de nextRoadInformation.streetName.text. https://docs.tomtom.com/routing-api/documentation/tomtom-orbis-maps/v3/guidance-instructions
- La guía calcula rutas solo para recogida o viaje con sesión Driver vigente, en línea y sin restricción. Tres muestras fuera de 50 m, al menos 8 s y 20 m de desplazamiento. Límite en memoria de una petición por minuto y cuatro intentos por tramo y montaje. Se conserva el orden de las paradas pendientes.
- Solo se sustituye la geometría de ayuda en Driver. Si el GPS vuelve a la ruta, cambia el tramo o se abandona la sesión se cancela la petición. Sin cambios en telemetría, viaje Passenger, validación de llegada o cobro.
- Pruebas de desvío, respuesta tardía, calle, rol, matching y mapas. Falta recorrido físico, incluyendo dos giros seguidos, trayecto rural y retorno desde segundo plano. No hay velocidad observada fiable en el snapshot. Quedan pendientes ETA dinámica, glorietas, siguiente maniobra encadenada, cámara por rumbo y continuidad de la guía en trayectos multilínea.

## Asistencia en trayecto y seguridad
- Velocidad GPS local y rumbo en seguimiento. Se omiten lecturas imprecisas y caducadas. El rumbo requiere movimiento de al menos 2 m/s. La brújula fija el norte y Recentrar recupera seguimiento.
- Tiempo estimado por proporción de distancia restante, sin cálculo de tráfico en vivo ni efecto sobre la tarifa. Se oculta al perder la referencia de ruta.
- Glorietas con salida explícita de Orbis en vimaCircles, independiente de vimaTurns. Segundo giro si está entre 15 y 100 m del primero. Solo se enlazan líneas con extremos idénticos.
- Seguridad de Passenger permite abrir el marcador de emergencias y compartir manualmente origen, destino, conductor y vehículo. Sin PIN, ubicación en vivo ni envío automático.
- Verificar en dos Android el rumbo al detenerse, norte manual, desvío, glorietas, audio, legibilidad del tiempo, cancelación del menú de compartir y apertura del marcador sin llamar.

## Recogida, efectivo y valoración
- En el campo Origen, «En el mapa» permite elegir libremente. «Ajustar recogida» guarda la referencia inicial durante ajustes sucesivos y muestra la distancia al centro cuando el mapa se detiene. El límite geodésico compartido es 200 m. La llegada conserva sus 150 m. Al cambiar el origen por GPS o búsqueda se descarta la referencia anterior.
- El Gateway vuelve a validar el límite y la cobertura comercial de ambos puntos. Solo origin se usa para calcular, cotizar, ofrecer y llegar. referenceOrigin es opcional y forma parte del borrador, la clave de operación y las alternativas.
- Modo conductor → Cuenta → Cobros en efectivo. GET /v1/driver/history?view=cash exige autorización vigente y filtra por conductor asignado. Páginas de 20. El subtotal bruto suma solo efectivo recibido en las páginas visibles. No representa utilidad neta.
- Viajes → Detalle de un viaje completado → valoración de 1 a 5. POST /v1/passenger/requests/{id}/rating exige propietario distinto del conductor. Se guarda una sola vez bajo el bloqueo de matching. Reenviar el mismo valor devuelve el recibo y cambiarlo devuelve conflicto. El perfil operativo calcula el promedio a una decimal. Sin cambios en permisos ni pagos.
- Compatibilidad de recuperación. La primera valoración añade passengerRating al registro terminado de matching-v1.json. Una versión anterior con lista estricta de campos no leerá ese registro. Para revertir funcionalidad conservar el lector actualizado, el campo y su validación. Mantener el volumen y respaldar ambos JSON antes de cualquier restauración. No restaurar una copia antigua sobre operaciones posteriores.
- Administración privada. Desde el contenedor activo ejecutar node scripts/driver-admin.cjs status. Solo consulta el estado, bloqueo, vehículo y últimas diez decisiones con fecha de la cuenta piloto configurada. Conserva el acceso por loopback autenticado. No crea administradores públicos ni cambia permisos.
- Prueba física por hacer con dos cuentas. Probar 199 y 201 m, cancelar la edición, elegir otro origen, verificar punto de llegada y precio, completar efectivo y revisar ambos historiales tras reabrir. Probar estrellas en ambos temas con tamaño de fuente grande.
