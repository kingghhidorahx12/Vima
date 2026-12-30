# Vima · Seguimiento

## 30 diciembre · Operación real y seguimiento privado

- Gateway a9d28e47-dcbb-4cb8-a0f0-4af70da4c567 activo con respaldo de catálogo. Ensayo aislado y cotejo de cuentas, viajes y catálogo contra Supabase correctos. El informe se puede regenerar en Windows con `./scripts/corte-vima.ps1` desde un equipo autorizado en Railway. Guarda el corte agregado en la carpeta local Vima/Informes del operador y admite -SinAbrir.
- Durante el trayecto tras validar PIN, el pasajero puede elegir resumen o enlace en Seguridad. Solo un enlace por cuenta, revocable. Se invalida al finalizar, cambiar de sesión, generar otro enlace, reiniciar el servidor o cumplir 15 minutos. No hay enlaces almacenados en disco ni restauración de enlaces. No compartir los enlaces en registros de soporte.
- Enlace con fragmento de alta entropía y consulta por POST. La página no carga mapas externos automáticamente. Solo al pulsar se comparte con OpenStreetMap la coordenada del vehículo redondeada a tres decimales. La vista se renueva cada 15 s mientras está visible y descarta posiciones de más de 30 s. Una vista abierta puede conservar el último dato hasta la siguiente comprobación. No hay acceso al PIN, vehículo, domicilio, identidad, cobros ni historial a través del enlace. El resumen elegido manualmente sigue incluyendo nombres, recorrido y vehículo.
- Preparar la carpeta de envío limpia con `node scripts/package-gateway.cjs <directorio-nuevo>`. Solo archivos de ejecución, herramientas de operación y dependencias del Gateway fijadas en el lock del proyecto. Verificar npm ci y npm audit en otra copia antes de enviar. No subir node_modules ni archivos de estado.

## 30 diciembre · Cierre y continuidad del piloto

- Conductor confirma el resultado del cobro, distingue incidencias y ve la espera para declarar ausencia. Seguridad accesible con el panel plegado. Probar los dos Android con pérdida de señal y retorno, recibo único y ambos resultados del efectivo. Para la prueba de seguridad verificar el menú sin llamar a emergencias.
- El Gateway incorpora corte privado, medición parcial de consultas y ensayo aislado de recuperación. Corregida la lectura del vehículo con claves reordenadas por JSONB. Una placa alterada sigue invalidando la aprobación. La copia del catálogo requiere activación separada. Ver SUPABASE_REPLICA.md.
- 559 de 559 pruebas, TypeScript, lint, worklets, splash, Hermes e aislamiento en ambas plataformas. PostgreSQL en memoria con datos ficticios y cinco pruebas de recuperación y réplica repetidas tras el ajuste del generador de informes. No se ha ensayado un respaldo real ni se ha cambiado la base alojada. Consultar VIMA_RELEASES.md para distinguir código y publicación.

## 30 de diciembre · Bloque 5, operación del piloto

Resumen de actividad, filtros, folios y estimación personal de combustible en la cuenta de conductor. Moderación de lugares con advertencia de proximidad. Herramienta local de prevalidación de decisiones privadas, sin modificar la autoridad. 552/552 pruebas y TypeScript aprobados. Comprobar en Android con cobros reales, tema oscuro y teclado abierto. Consultar VIMA_RELEASES.md para la publicación conjunta.

## 30 de diciembre · Bloque 3, implementación local

Guía de recogida y destino, maniobras, recordatorio de proximidad, cámara manual y de carretera, rechazo de muestras inválidas y recuperación de recálculos interrumpidos. Se mantienen los límites de reintentos y el recorrido comercial. Pasaron 549/549 pruebas, TypeScript, lint, worklets, splash, exportación Hermes limpia e aislamiento en Android e iOS. Voz simulada en pruebas. Sin publicación ni validación física. Ver recorrido de comprobación en el plan.

## 30 de diciembre · Bloque 4, implementación local

Horizonte común de cuatro montañas, panel plegable de viaje en ambos roles, avance según GPS, carga accesible, ajustes en tarifas, perfiles, historial, recibo y mapa. Sin dependencia nueva ni cambios de servidor.

La primera corrida dejó cuatro fallos de arranque y búsqueda. Tras ajustar animaciones y comprobar el estado accesible de carga, pasaron 545 de 545 pruebas. TypeScript, lint, worklets, splash, exportación Hermes limpia Android e iOS y aislamiento de fixtures y release pasaron. Sin publicación. Falta el recorrido físico descrito en el plan.

[Prioridades, evidencia y siguiente acción](PLAN_VIMA.md) · El historial inferior conserva decisiones por fecha.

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
## Dos recorridos de Atlacomulco · 28 de diciembre

- Driver usa la muestra local reciente de la sesión para el mapa durante la asignación. El servidor conserva la autoridad de llegada, estado y cobro. El teléfono puede perder internet y seguir recibiendo GPS en primer plano.
- La voz inicia activa por tramo. La guía usa primero maniobras de Orbis. Si faltan, describe únicamente cambios aislados de dirección de la línea de navegación. No deduce calles, carriles ni permisos de giro. En los últimos 15 m muestra proximidad sin finalizar automáticamente.
- El PIN capturado se puede revisar y el pago distingue importe pendiente de un monto real. Passenger muestra una ficha compacta durante viaje y pago, distancia y tiempo proporcionales cuando el GPS es reciente y ubicación antigua desde 20 s. El recibo distingue cierre anticipado.
- Pendiente en Android con ambos teléfonos: comprobar audio es-MX, conversación con música, rumbo, tráfico al cambiar capas, teclado, cobro sin red y recuperación. No se ha confirmado la causa de la ausencia de instrucciones en las respuestas reales.
- Revisar el cierre de $81 a $103 con el registro de liquidación antes de decidir reglas. El segundo viaje mantuvo $76. No tratar tiempos de desconexión como espera facturable sin evidencia. Gasolina reportada $23.99 MXN/L, rendimiento por medir.

### Gasolineras por verificar antes de publicar pines

| Viaje y archivo | Minuto | Referencia |
|---|---|---|
| 1 · 1.38.11 | 05:20–06:20 | Circuito y Oyamel |
| 1 · 1.38.11 | 09:20–09:40 | MEX 55 y Álamo |
| 2 · 1.45.40 | 08:15–08:32 | Hacia Tecoac, cerca de 2 de Abril |
| 2 · 1.45.40 (4) | 00:48–01:02 | Circuito y 28 de Febrero |
| 2 · 1.45.40 (4) | 01:55–02:15 | Circuito y Sierra Blanca |

Cotejar acceso y posibles duplicados en Oyamel. Las dos primeras se infieren de paradas y las tres últimas están narradas.

## Seguimiento de viajes de diciembre
- El lector de maniobras acepta puntos GeoJSON de Orbis y el formato anterior. Probar voz, repetición y cambio de tramo en Android en movimiento.
- Tiempo restante visual con progreso reciente y descarte de saltos. No interviene en cobros. Se actualizaron oferta y controles del conductor.
- Cinco referencias aproximadas de combustible por zona. Verificar físicamente ubicación y acceso antes de atribuir marcas o entradas.
- Solicitudes nuevas con earlyCeiling quote-v1 cobran en cierre anticipado el menor entre medición y tarifa acordada. Las anteriores mantienen su regla. Tras la primera escritura nueva, cualquier reversión debe conservar el lector y cálculo compatibles. Respaldo previo de matching en el volumen, sin reemplazar recibos.
- 516/516 pruebas, worklets, splash y aislamiento del export Android aprobados. Prueba física pendiente.

## Catálogo compartido y navegación Driver
- El Gateway permite leer puntos con sesión productiva. Sólo el titular configurado en VIMA_DRIVER_PILOT_ACCOUNT_ID publica. El catálogo se guarda en public-points.v1.json del volumen mediante escritura serializada y reemplazo atómico. Incluirlo en respaldos antes de sustituir el volumen.
- En Passenger, abrir el mapa con la cuenta piloto en el teléfono original sincroniza los puntos personales existentes. Los demás conservan los suyos en privado. Actualización al abrir, volver al primer plano y cada dos minutos.
- El pin fijo marca el establecimiento. El segundo pin opcional y la calle identifican un acceso por lugar. Se puede completar una entrada faltante, sin sobrescribir otra existente. El acceso se utiliza al seleccionar el punto desde el catálogo. No se reescriben viajes ni favoritos anteriores. Confirmar el acceso en campo.
- Driver sigue con perspectiva durante recogida y trayecto. Norte arriba restaura vista plana. Modelo paramétrico original en scripts/render-navigation-car.cjs, render previo para Metro con 15 pinturas. Gris por defecto. Probar en Android rumbo, maniobras lentas, controles y vista nocturna.

## Conducción desde el primer GPS
El conductor conserva el sedán de su perfil incluso parado y sin rumbo. En seguimiento automático la vista trasera prerenderizada queda fija en la parte inferior del mapa útil y se oculta el símbolo duplicado. Cámara a 60 grados con rumbo GPS o, como referencia exclusivamente visual, el segmento de ruta cercano y no ambiguo. Al explorar se usa la coordenada del vehículo y al pulsar Seguir vehículo se recupera el seguimiento.
En ASSIGNED e IN_PROGRESS la guía visual identifica el tramo desde el inicio. Se anuncia con voz habilitada al localizar el vehículo sobre la ruta. La vista previa de la próxima maniobra del proveedor funciona antes del umbral de aviso de 180 m. Sin GPS reciente o sin ruta se informa el estado. Ningún cálculo interviene en telemetría o cobro.
55 pruebas focales, TypeScript, lint de archivos afectados y aislamiento Android aprobados. Voz simulada. Falta comprobar audio, cámara y fluidez en el teléfono.

## Revisión Android · vistas por etapa

- Driver disponible y oferta. Sedán blanco orientado por GPS y mapa plano. Título y estado centrados entre controles. Verificar títulos de dos líneas con fuente grande.
- Recogida y trayecto. Cámara de seguimiento con sedán del color registrado. Al explorar manualmente se usa el marcador de mapa. Verificar reanudación de seguimiento y cambio de tema.
- Llegada y cobro. Recuperar vista plana al salir de la navegación. Probar retorno a disponible sin arrastrar el encuadre previo.
- Passenger Inicio y búsqueda. Mantener listas y direcciones a la izquierda. Investigar el aviso inicial si vuelve a aparecer con conexión estable.
- Ubicaciones y alternativas. Conservar tarjetas superiores. Encuadres automáticos con contexto mínimo de 200 m para puntos muy cercanos, independiente de las reglas comerciales.
- Recogida, viaje y pago. Centrar estado, ETA y ayuda. Verificar en Android el espacio libre inferior y sincronía del encabezado al pasar de llegada a viaje. No se ha reproducido una desincronización persistente.

## Puntos de interés y lectura del viaje · Android
- Símbolos desde zoom 10, tamaño constante y colisión nativa. El catálogo local verificado conserva sus coordenadas. La ficha en Inicio abre el flujo de destino normal, sin solicitar un viaje automáticamente.
- Origen índigo circular, llegada verde con diamante. El estado fuera de zona conserva el rojo.
- Edición y baja del catálogo compartido mediante POST autenticado con expected y replacement para edición. Solo el publicador puede modificar la versión actual. Los IDs retirados sobreviven a reinicios y se excluyen de la sincronización. Los puntos privados de otras cuentas siguen separados. No se cambian viajes ni recibos históricos.
- La entrada vehicular se coloca con pin. El servidor normaliza la calle ausente a una etiqueta compatible con clientes anteriores. El icono permanece en el edificio. Publicar Gateway antes del cliente.
- Revisión de los videos previos. El pasajero repite título en mapa y panel. A 89 s ambos ya indican viaje en curso. El origen tapa parte del coche detenido. En Driver, la confirmación de cierre reduce el espacio de guía. A 104 s figura cierre anticipado a 0 km por $50. Comprobar la tarifa mínima contra el recibo antes de inferir un error de cobro.
- Validación física pendiente con mapa de ciudad, selección, edición y borrado entre dos cuentas, fuente grande y teclado.

## Catálogo moderado, ubicación y paneles
- Los pasajeros envían propuestas desde Agregar punto de interés. Solo el administrador recibe la cola en Revisar propuestas y puede aprobar o rechazar. Los puntos privados antiguos se conservan en el dispositivo sin enviarse automáticamente desde cuentas Passenger. Las propuestas se guardan en el mismo documento del catálogo mediante escritura serializada. Límite de 20 pendientes por cuenta y 500 totales.
- El botón de lugares está en la columna del mapa. Categorías en orden alfabético con ilustraciones. La elección de destino omite Mi ubicación. Se mantiene el fondo verde en los paneles y se distinguen los controles por color.
- Passenger espera hasta 12 s por una lectura de hasta 30 s y 50 m de precisión, libera el observador y reintenta tras 10 s en primer plano si no hay lectura y el flujo lo permite. El permiso denegado requiere habilitarlo en Android. El ajuste manual se conserva.
- Despliegue Gateway antes de Android. Validar en dos teléfonos la aprobación y el rechazo, el GPS en interiores y al volver de segundo plano, y el espacio de controles en pantalla compacta.

## Apertura ilustrada
JourneyHorizon comparte un paisaje original de carretera entre la recuperación de sesión y la preparación del mapa. Las dos ilustraciones generadas para Vima se incluyen localmente en JPEG. El tema elige día o noche. No se añade espera ni se modifica el splash nativo. Se omite el paisaje en horizontal, con menos de 500 dp de altura o texto superior a 1.6x. Errores y cierre de sesión mantienen su presentación. Revisar en Android el arranque frío y caliente, errores, cambio de modo y movimiento reducido.

Continuidad del piloto por orden de riesgo
- Viaje en dos teléfonos. GPS, seguimiento, audio de ambos tramos, recuperación tras bloqueo y pérdida de red, cancelación y conciliación del efectivo.
- Experiencia. Revisar Driver y Passenger por etapa, legibilidad en movimiento, avisos, seguridad y accesibilidad. Reservar el arte para superficies que no compitan con la conducción.
- Operación. Comprobar restauración de respaldos, administración de vehículos, conductores e incidencias antes de ampliar el piloto.
