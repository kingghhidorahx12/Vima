# Vima · Plan vivo del piloto Android

Objetivo inicial: completar un viaje con dos teléfonos, de la apertura al recibo, sin reiniciar ni requerir instrucciones externas. Escala de referencia de diseño: 100 pasajeros y 10 conductores, sin afirmar capacidad probada.

## Bloque 5 · Operación del piloto

### Prueba del 30 de diciembre · revisión visual por muestras

- Pasajero 12.11.41. Alrededor de 00:15 la restauración agota la espera. El reintento recupera Inicio. Conservar la ilustración en el error para evitar el corte visual. Al mover el pin falta explicar el botón desactivado. Al elegir rutas aparecen las tres tarifas pero sobra espacio alrededor de la geometría. El panel plegado sí libera el mapa.
- Conductor 12.11.29. La oferta hacia 01:23 carece de trazos. Al aceptar se ve un fotograma con el panel vacío y durante el PIN vuelve la vista cenital. En marcha, la voz y la maniobra compiten con la información de velocidad. Al final el aviso de cercanía y la decisión de cierre son distinguibles.
- Ambos muestran reintentos, incluso en la transición a cobro. Verificar latencia, reconexión e idempotencia con registro de eventos antes de atribuirlo al GPS o al servidor.
- Cambios en preparación. Dos geometrías opcionales solo en la oferta del conductor, encuadre conjunto, cámara de conducción al esperar PIN sin guía de maniobras, alta desde Lugares y ajuste de altura de resultados. Revisar ambos temas, teclado, mapa manual y reducción de movimiento.
- Avisos Android 0.0.5. Activación voluntaria en Perfil o Cuenta de conductor. Firebase Messaging 25.1.3. El archivo privado de cliente VIMA_ANDROID_FCM_FILE corresponde a EAS. VIMA_FCM_SENDER es exclusivo del Gateway. Conservar la cuenta de envío limitada a cloudmessaging.messages.create. Sin credencial el envío permanece apagado. No incluir credenciales en Git. La suscripción en memoria se renueva al abrir la app. Probar con pantalla bloqueada, permiso denegado, rotación, cierre de sesión y oferta vencida.

### Cierre, seguridad y continuidad

- A6. El conductor verifica efectivo o incidencia antes de enviarla. Solo se habilita con liquidación del viaje y sin órdenes pendientes. El contador para ausencia es informativo. La decisión de los cinco minutos sigue en el servidor.
- A7. Seguridad funciona también con el panel de conducción plegado. El conductor puede compartir su vehículo o abrir el marcador. El pasajero puede compartir un enlace privado de ubicación aproximada durante el recorrido. Probar en ambos dispositivos. Los avisos en segundo plano requieren integración nativa.
- C1. Ver SUPABASE_REPLICA.md. Respaldo ampliado activo en producción y ensayo aislado de recuperación verificado.
- C2 y C3. Ejecutar `./scripts/corte-vima.ps1` en el equipo autorizado para consultar el informe privado. No publicar el informe. Es un resumen de lectura sin datos individuales. Los intentos, fallos y bytes de TomTom se reinician con el proceso y no miden facturación ni consumo móvil. Pendientes gestión de documentos y roles, batería y medición de costos reales.

### Funciones anteriores

- Cuenta de conductor muestra vehículo, último estado, efectivo recibido, pendientes, incidencias y folio si existe. El filtro cambia el detalle. Los totales y kilómetros corresponden a los recibos cargados, identificados por viaje, y se amplían al pedir más páginas.
- Estimación opcional de combustible en MXN. Precio de referencia editable de 23.99 por litro, rendimiento introducido por el conductor. Valores temporales de la vista, sin inferir kilómetros de aproximación, ganancias netas ni cargos.
- Administración de lugares con búsqueda y revisión por lotes de diez. Las coincidencias por categoría o nombre normalizado a 50 m o menos del lugar publicado son avisos. La decisión sigue siendo manual y se comprueba en el servidor.
- Administración privada de conductores. Pasar el JSON por stdin a `node --experimental-strip-types scripts/preview-driver-decision.ts` para revisar formato y acción con el validador del Gateway. No comprueba la existencia de la cuenta ni escribe. Para ejecutar se conserva el mecanismo autenticado del contenedor activo. No se incluye ninguna credencial en la app.

## Bloque 3 · Conducción y navegación

- Recogida y destino comparten la guía. Flechas dibujadas y salida numerada de glorieta según datos del proveedor. Una maniobra anunciada con antelación admite un recordatorio próximo si han pasado al menos 8 s y se han descontado 60 m de distancia al giro. Las curvas inferidas del trazo no reciben ese segundo aviso.
- El seguimiento vuelve tras 12 s sin mover el mapa. La cámara abre el encuadre al superar 65 km/h y lo conserva mientras se mantengan más de 55 km/h. Son umbrales de cámara, no límites de circulación.
- Recálculo local del conductor. Verifica inicio, posición reciente, paradas pendientes en orden y final antes de sustituir la línea de guía. No escribe en la cotización ni en el medidor. Al interrumpir el recálculo se descarta su respuesta y se indica la falta de guía al reconectar fuera de ruta.
- Validación física pendiente con dos Android. Revisar recogida, PIN, destino, voz silenciada y activa, última maniobra, glorieta, desvío con parada, pérdida de red y GPS, regreso al primer plano y mapa manual. El pasajero debe conservar el recorrido contratado y la última posición conocida durante la desconexión. Comprobar movimiento reducido con el vehículo detenido.

## Bloque 4 · Horizonte y movimiento

- Una sola máscara de cuatro montañas detrás del panel blanco. El fondo central, las dos laderas y el primer plano comparten proporciones entre Inicio, Pasajero y Conductor. Regenerar con `node scripts/horizon-mask.cjs` si cambia el dibujo.
- Durante el trayecto, tocar o arrastrar el tirador permite ampliar el mapa. El estado se limita al viaje actual. Comprobar en ambos teléfonos que una incidencia o un cambio a cobro recuperen el panel y que se conserve la guía. Comprobar también el acceso a seguridad del pasajero con el panel plegado.
- La carga tiene texto accesible y movimiento sin porcentaje simulado. El progreso del trayecto depende de datos recientes. Revisar señal intermitente, cambio de rol, tema oscuro, texto grande y movimiento reducido.
- Pendientes de producto independientes del diseño visual: fotografías verificadas, geometría histórica para miniaturas y audio adicional. No inventar recorridos ni requerir un módulo nativo de sonido para esta entrega.

## Bloque 2 · Cartografía y búsqueda

- 44 categorías en 11 grupos. Los filtros del mapa admiten selección por grupo o categoría. La búsqueda explícita incluye lugares ocultos en el mapa, con coincidencias de nombre y cercanía, acentos y sinónimos. El acceso vehicular permanece separado del punto del edificio.
- 26 pictogramas originales de 24 dp con tres densidades. Las referencias urbanas tienen prioridad sobre servicios de barrio al alejar la cámara. Sin dependencias nuevas.
- Gateway primero. GET /v1/geospatial/catalog-points?version=2 incluye el catálogo ampliado. Los clientes antiguos reciben las 18 categorías que pueden interpretar. La escritura y la aprobación conservan identidad y autorización existentes. Tras guardar categorías nuevas, mantener un lector compatible en el servidor para cualquier rollback.
- Pendiente de ubicación comprobada antes de incorporar negocios. Cineplex publica Isidro Fabela Norte 601, diferente de la referencia de Plaza Atlacomulco en Vima. No reutilizar ese pin ni inventar entradas. Revisar con el administrador cualquier ficha escolar mal categorizada.

## Prueba de dos teléfonos del 29 de diciembre · A2, A4, A5, A6 y B3

- A2. El aviso del pasajero a 02:53 era una renovación de GPS que siempre exigía otra pulsación. Se distingue permiso, servicio apagado y señal insuficiente. Se conserva la carrera entre la lectura reciente y el GPS. Al revisar puntos se renueva una lectura automática antigua. Tras 30 s la solicitud vuelve a comprobarla y solo continúa con coordenadas idénticas, borrador vigente y tarifa válida. Se conservan el pin manual y los reintentos de una solicitud incierta.
- A4. Tras el rechazo de la primera acción a 01:49 seguían visibles controles activos. Una oferta declarada inactiva o inexistente queda bloqueada por ID. No se pudo atribuir el rechazo original a una causa del servidor. El texto de recogida ya distingue al pasajero.
- A5 y B3. Menos altura variable durante la marcha, nombre del destino en Opciones, avisos de maniobras encadenadas y distancia de anticipación ajustada por velocidad. La guía solo describe continuidad recta cuando hay una indicación lejana y el tramo siguiente la respalda.
- Llegada. Hasta 80 m se muestra aproximación. Hasta 30 m se destaca el pin con un pulso breve y un halo estático, sin pulso con movimiento reducido. Exige GPS de menos de 10 s, avance inequívoco y proximidad tanto por ruta como al pin. La voz respeta el giro pendiente. El aviso no confirma llegada, no altera los 150 m de recogida y no liquida el viaje.
- A6. Un título por estado y total de la liquidación junto al aviso de efectivo. Conservar confirmación del conductor y recibo del servidor.
- Validación local. Suite completa inicial 537/539. Se centralizaron los acentos de mapa y guardados y se actualizó la expectativa de borde de Capas al morado ya publicado. Las dos regresiones quedaron en verde al repetir los archivos afectados, 23/23 de tema, acciones y mapas y 8/8 de presentación con caso adicional día/noche. TypeScript, lint, worklets, splash, aislamiento Android y diff-check correctos. Exportación Hermes 0.0.4 con Gateway productivo. Sin cambios en el servidor.
- Validación física pendiente. Probar en dos Android con permisos y GPS desactivados y recuperados, solicitud con ubicación idéntica y cambiada, oferta caducada y nueva, último giro, calle paralela, pérdida de GPS, llegada y cierre con efectivo. Comparar día, noche y movimiento reducido. Verificar desfase del coche con video y muestras sincronizadas antes de atribuirlo a la cámara.

## Punto de partida · 29 diciembre 2026

- OTA 01a2c291-8873 (e78c097): la adquisición de ubicación acepta una lectura en caché de hasta 5 s con precisión válida mientras espera GPS. Prueba física pendiente. El endpoint /ready respondió en 6.4 s y después en 0.31 s desde la computadora; esto no identifica la causa de la espera de sesión en Android.
- La suite completa y la prueba física se reservan para el cierre de la etapa. Mantener verificaciones específicas para cambios que afecten cuentas, ubicación, viajes o cobros antes de publicar.

- Última versión revisada: 4cc5a3e, OTA 01a2c27e-0f28, runtime 0.0.4. Arte de apertura publicado, 86 pruebas focales aprobadas en esa entrega. El usuario aprobó el rumbo visual. No se ha verificado la apertura nocturna en el video.
- SVID_20261229_095332_1.mp4, tiempos de grabación aproximados: 06–12 s verificando cuenta, 17–20 s recuperando viaje, 22 s mapa sin posición, 30 s aviso de fallo, 35 s nuevo intento, 41 s punto visible, 59 s buscador. No hay evidencia de la causa de red ni de la exactitud del punto.
- **Primero A1 y A2 juntos.** Medir por separado inicio, identidad, consulta de viaje, mapa listo, permiso, primera muestra y primera muestra válida. Registrar solo tiempos y motivos de descarte. Comparar frío/caliente y permisos, sin registrar coordenadas, identidad o tokens. Revisar currentPlace.ts, freshFix, usePassengerFlow y restauración. Actualmente la observación espera hasta 12 s y la consulta convierte los fallos no cancelados en null. No atribuir la demora al servidor sin evidencia.
- Primera entrega visual siguiente: B1 en acceso y búsqueda, estados vacíos de Viajes y Pagos. Mantener navegación y mapa útil.

## Cómo continuar en cada sesión

1. Comprobar rama, HEAD, cambios ajenos y última entrega. Leer esta página y solo los contratos del bloque activo. Si la versión instalada difiere, anotarla.
2. Agrupar tareas que comparten flujo y pruebas. Seguir con el siguiente trabajo viable sin esperar una nueva sesión. Registrar cualquier solicitud nueva bajo su ID antes de cambiar de foco.
3. Para cada ID anotar estado (pendiente, implementado, probado, publicado, verificado físico o bloqueado), evidencia, versión y siguiente acción. Conservar fallos y diferenciar simulación de prueba real.
4. Validar regresiones focales por cambio y suite pertinente al cerrar. Comprobar accesibilidad, claro/oscuro, texto grande, movimiento reducido y Android compacto. Revisar diff, aislamiento, compatibilidad y alcance autorizado. Registrar SHA, OTA o backend solo si se publican. No cerrar un caso físico por pruebas automatizadas.
5. Actualizar el punto de partida y enlazar resultados en VIMA_PROGRESS.md. Entregar al usuario cambios, prueba y pendiente concreto sin repetir el plan.

## A · Operación y seguridad — pendientes de verificación o mejora

- [ ] A1 Inicio y cuentas. Google nuevo/existente, sesión expirada, reintento, offline, logout, cambio de cuenta/rol y respuestas tardías. Sin doble espera ni mapa operativo que oculte un viaje activo.
- [ ] A2 GPS. Interior/exterior, ubicación aproximada, desactivada y antigua, regreso del fondo, llamada y pantalla bloqueada. Explicar el fallo, recuperar sin reiniciar, mostrar incertidumbre y respetar pin manual. No rebajar precisión para aparentar éxito.
- [ ] A3 Búsqueda y recogida. Cercanía, Garis, iglesias, accesos reales, favoritos, pin en ambos extremos y GPS tardío. Comprobar 200 m de ajuste y 150 m de llegada por separado. Validar rutas alternativas, tráfico por sentido, MEX 55 al cambiar zoom y cotización vigente tras cancelar.
- [ ] A4 Asignación. Oferta con destino, acceso, distancia, tiempo e importe; disponibilidad reciente, tiempo real de recogida, reintento sin duplicados, cero conductores, cancelación y reasignación antes del PIN. Evaluar disponibilidad agregada sin revelar ubicaciones precisas.
- [ ] A5 Conducción. Dos tramos, maniobras y voz reales, desvío y recálculo, glorietas, cámara y rumbo, seguimiento manual, avance de ruta, ETA, telemetría antigua, reconexión, velocidad y límites solo con fuente fiable. Verificar ambas perspectivas en movimiento.
- [ ] A6 Cierre. PIN, espera, cierre normal/anticipado, mínimo entre tarifa y medición en anticipado aplicable, sin GPS, efectivo pendiente/recibido/incidencia, reintento offline, recibo único y valoración. Acordar reglas de espera, cancelaciones y cambios de destino antes de nuevos cargos.
- [ ] A7 Seguridad. Avisos en segundo plano, comunicación protegida, compartir con caducidad, contactos y emergencia, paradas y desvíos, reportes, bloqueo, objetos perdidos, GPS anómalo, privacidad y retención. Verificar antes de incorporar desconocidos.

## B · Experiencia y dirección artística

- [ ] B1 Usar road-day.jpg y road-night.jpg como referencia de luz, profundidad y textura. Derivar la curva de carretera para separadores y transiciones, horizonte de montañas para fondos, luz coral para detalles y azul del coche como acento. Mantener verde Vima en acciones. Ilustrar momentos de espera o vacío; no convertir cada pantalla en una portada.
- [ ] B2 Inicio y búsqueda. Preservar tarjeta curva, fondo verde y controles. Priorizar búsqueda, recientes y categorías sobre administración. Revisar la ficha de escuela con subtítulo de terminal visible a 59 s antes de cambiar datos. Unificar iconos, espaciado, contraste y teclado.
- [ ] B3 Viaje. Transición continua puntos → rutas → solicitud → asignación → PIN → en curso → pago. Paneles compactos, acción principal siempre visible y alertas legibles. En conducción reservar mapa, vía, avisos y maniobra. Pulir pines, POI, movimiento, sonido y hápticos sin distraer ni simular avance.
- [ ] B4 Perfil, historial, pagos y conductor. Fotos verificadas, identidad de vehículo, repetir viaje, desglose, calificaciones, ganancias, kilómetros y combustible con precio configurable. Evaluar paradas, terceros, cambio de destino y programación contra contratos existentes.

## C · Operación del negocio

- [x] C1 Ensayo aislado de recuperación de cuentas, viajes y catálogo, reglas de acceso, huellas contra Supabase y reversión verificada en PostgreSQL de prueba. El volumen del Gateway conserva la autoridad. Ver SUPABASE_REPLICA.md.
- [ ] C2 Administración web privada. Roles, aprobación de conductores y vehículos, documentos, vigencia, suspensión, catálogo moderado, incidencias, tarifas y zonas con historial. Métricas de viajes y finanzas.
- [ ] C3 Calidad. Medir batería, datos, consultas TomTom, errores y costos por viaje. Automatizar dos clientes y fallos de red. Extraer secciones de PassengerScreen por cambio probado, sin reescritura global.
- Después del piloto: pagos electrónicos, promociones, suscripciones, iPhone y expansión.

Historial y decisiones previas en [VIMA_PROGRESS.md](VIMA_PROGRESS.md).
