# Estado real del proyecto

## Soporte de viajes y pagos · 31 de diciembre de 2026

- Passenger puede abrir Ayuda en el detalle del viaje o pago. Driver puede abrir Ayuda desde el recibo de un cobro. El reporte tiene folio y estado privado. Se conserva el mismo folio al reintentar un envío idéntico.
- La bandeja privada de terminal muestra reportes y correcciones vehiculares. Un administrador puede marcar los casos abiertos, en revisión o resueltos. Registrar soporte no cambia cobros, viajes ni la autorización del vehículo. Ver [operación de Soporte](SOPORTE_PILOTO.md).
- Gateway Railway `aec6100a-38d3-429c-9bba-d9fc267766a6` en SUCCESS. Se comprobó disponibilidad, rechazo anónimo y ausencia de bandeja en la API pública. Se conserva la misma foto privada autorizada.
- 572 pruebas aprobadas en la suite, 14 de autoridad y un caso focalizado de interfaz repetidos con los últimos ajustes. TypeScript, lint, diff y aislamiento de los paquetes Android/iOS correctos. Falta comprobar el reporte y su revisión desde los teléfonos del piloto.

## Perfil y revisión vehicular · 31 de diciembre de 2026

- Perfil permite guardar el nombre visible en la misma cuenta. El Gateway actualiza juntos el nombre de la cuenta y el perfil Driver existente. Perfil muestra el proveedor vinculado. El contrato mantiene la identidad de Google pseudonimizada y no expone el correo.
- Cuenta Driver permite solicitar una corrección y recuperar el último folio. Reenviar el mismo texto recupera el mismo folio. El operador consulta las solicitudes desde el contenedor autorizado con node scripts/driver-admin.cjs vehicle-corrections. El envío no modifica el registro del vehículo.
- La foto se consulta solo en Cuenta Driver del titular aprobado y corresponde a su placa actual. Con autorización expresa del titular se incluyó en el despliegue privado del Gateway. El primer acceso autorizado la guarda en el volumen. El archivo queda fuera de Git y del APK. Si el servidor no tiene foto, la app conserva la ilustración cuando está disponible. Falta confirmar que aparezca desde la sesión del titular.
- Pasaron 572 pruebas de la suite y 28 pruebas focalizadas de HTTP e interfaz en la revisión final. TypeScript, lint de los archivos afectados, diff y aislamiento Hermes Android/iOS verificados. Falta validar el flujo autenticado en un teléfono.

## Perfil, Cuenta Driver y actividad · 30 de diciembre de 2026

- Perfil agrupa actividad, preferencias, permisos y sesión. Viajes y Pagos abren sus pantallas existentes. Lugares guardados abre el gestor de Casa, Trabajo y Favoritos desde el mapa tras recuperar el estado del pasajero. Al abrirlo no se crea un viaje ni se cambia su destino.
- Cuenta Driver muestra la condición habilitada en el modo productivo, el estado de disponibilidad y la ilustración del Honda City solo cuando coincide modelo y color. Un acceso lleva al resumen de cobros. El recibo aparece antes de la valoración y la referencia de incidencia se puede copiar.
- Siguen pendientes un contrato de edición del nombre que mantenga sincronizado el perfil de conductor, la cuenta vinculada visible, el registro de fotos verificadas y un canal de soporte para corrección de datos.
- Suite final de 570 pruebas aprobada. TypeScript, lint de archivos afectados y diff correctos. Falta verificar las pantallas en Android físico.

## Recuperación de sesión y GPS de recogida · 30 de diciembre de 2026

- Passenger recupera el viaje activo antes de adquirir GPS para una nueva recogida. Si está sin conexión, la pantalla explica la espera y la recuperación se reanuda al volver internet.
- Android con permiso aproximado indica cómo habilitar la ubicación precisa. El selector de origen permite abrir Ajustes, reintentar el GPS o marcar la recogida en el mapa. Se mantienen los umbrales de precisión y frescura existentes.
- 569 pruebas aprobadas. TypeScript, lint de archivos afectados, diff y aislamiento de paquetes Hermes Android/iOS correctos.
- Pruebas físicas pendientes. Verificar con un viaje activo al abrir la app sin red, el regreso de la conexión y la recuperación tras cambiar de aproximada a precisa. Medir en el teléfono cada etapa de arranque y primera lectura válida.

## Identidad visual y cierre con conexión intermitente · 30 de diciembre de 2026

- Inicio de la app, restauración y mapa comparten marca y paisaje día/noche. Se mantiene el splash nativo instalado. El acceso con Google y el recibo usan el paisaje en formato horizontal. Indicador Vima, ruta de espera sin porcentajes ficticios, pausas en segundo plano y compatibilidad con movimiento reducido.
- Passenger muestra las acciones de mapa y alta de lugar juntas al elegir destino, una búsqueda con el Mustang, PIN junto al conductor y un recibo que separa el importe de los datos de recorrido. Capas conserva controles accesibles para tráfico e incidentes.
- Driver comparte cabecera de viaje, atajos de voz y llegada con mayor contraste. Si ya se guardó un cierre, el envío de muestras deja de competir con él. El cobro sigue requiriendo acción expresa del conductor.
- Ante respuesta perdida, el registro local coteja la asignación, tipo y secuencia de cierre con la liquidación del servidor. El cierre o la declaración de pago pendientes se reintentan en primer plano con conexión, a intervalos crecientes de 4 a 30 segundos. Se conservan las claves de operación. Sin cambios en tarifas, Gateway, esquema, credenciales ni dependencias.
- 567 pruebas aprobadas, TypeScript, ESLint, worklets, splash y diff correctos. Hermes Android/iOS y aislamiento de ambos paquetes verificados.
- Validación física pendiente en dos Android. Revisar arranque claro/oscuro y movimiento reducido, capas y PIN con texto grande, llegada, pérdida de señal durante el cierre, recuperación sin reiniciar y un único recibo de pago.

## Conducción y recogida · 30 de diciembre de 2026

- Oferta con dos tramos disponibles. Centrar recupera ambos trazos con margen para el panel. Al confirmar se oculta el reintento hasta conocer el resultado.
- En el PIN con menos de 215 puntos de mapa libre se compacta el vehículo y se retiran los controles secundarios. La preferencia de panel plegado se recupera tras interrupciones del mismo viaje.
- La guía prioriza la primera maniobra a 180 m o menos. El aviso de llegada requiere cercanía por ruta y distancia directa. La pregunta de llegada requiere además velocidad de 0 km/h y hasta 15 m. El conductor conserva la confirmación manual.
- Passenger estima la recogida con progreso en ruta y muestras recientes. A los 20 s de antigüedad muestra la edad de la posición. En pago se retira la ruta prevista. Sin cambios en Gateway, telemetría ni tarifas.
- 566 pruebas aprobadas. TypeScript, lint de archivos afectados, worklets y diff sin errores. Pendiente comprobar en dos Android el audio con música, PIN con teclado, pan y centrado de oferta, recuperación de señal y llegada. El cierre con red intermitente requiere investigación independiente.

## Passenger · búsqueda cercana y comparación de rutas

- En `SVID_20261227_094621_1.mp4`, «Iglesia del Señor del Huerto» colocó primero un templo de Ciudad de México. En el Gateway publicado se reprodujo el santuario local a 615 m, detrás de tres homónimos a más de 60 km. Passenger usa la ubicación del dispositivo como referencia de búsqueda, muestra la distancia cuando se conoce y distingue la caché por posición. El Gateway prioriza coincidencias cercanas sin excluir destinos lejanos. Si faltan coincidencias próximas, intenta una consulta complementaria a TomTom en un radio de 15 km, con 1.6 s de plazo y conservando la respuesta nacional.
- El catálogo incorpora el Santuario del Señor del Huerto del centro de Atlacomulco con el alias del video. Se contrastó el detalle TomTom con la referencia cartográfica y se vincula solo esa identidad para evitar un duplicado. Los templos homónimos conservan sus identidades. [Plan municipal](https://sedui.edomex.gob.mx/sites/sedui.edomex.gob.mx/files/files/planes_municipales/edomex/P.M.D.UA_.pdf#page=121) · [Nodo del santuario](https://www.openstreetmap.org/node/11203649915).
- La búsqueda pierde el borde brillante. Los paneles usan la paleta de Inicio, Sol/Luna permanece arriba a la derecha y el mensaje al confirmar ubicaciones queda centrado. Las tarjetas de tarifas permanecen en la fila superior, ordenadas por el lado de su trazo y con las etiquetas «Recomendada» y «Alternativa». La cámara reserva el alto medido de la fila.
- Pendiente comprobar en Android físico la búsqueda sin escribir el municipio, el teclado, los paneles en ambos temas y la comparación de tres rutas.
- Viajes, Pagos y Mi perfil se recorren con la barra inferior y dejan libre de flechas la cabecera. Los detalles conservan su acción Volver.

## Silueta de la tarjeta de Inicio Passenger

- En la revisión de `SVID_20261227_092239_1.mp4`, el destino queda oculto hasta asentarse el panel y la fila superior de tarifas pierde el orden visual de las alternativas. Con la cabecera y el contenido medidos, la revisión ahora encuadra los dos pines durante la transición. El encuadre comparativo usa el menor margen lateral simétrico que libra los controles del mapa.
- La comparación ordena las tarjetas por los tramos proyectados que distinguen a cada ruta. La fila superior conserva ese orden cuando los anclajes no caben. Los importes y tiempos quedan centrados y la principal y la seleccionada tienen énfasis propio. Se armonizaron los controles de búsqueda, revisión y selector con las superficies de Passenger. El respaldo usa un verde intermedio más oscuro con la misma transparencia.

- Después de revisar `89653.jpg`, el respaldo vuelve a menta claro, baja 6 dp y pierde la línea de realce del borde. Casa, Trabajo, Favoritos y los controles del mapa comparten una sombra más visible hacia abajo. La estrella mide 26 dp. La forma aprobada del panel blanco y los botones de 44 dp se conservan.

- La comparación de `89652.jpg` con `89528.png` mostró pendientes superiores casi rectas y hombros demasiado cortos. La máscara superior usa la curva medida en la referencia y baja 50 dp hasta quedar vertical en los costados, con una unión solapada de 8 dp. El respaldo vuelve al verde oscuro con la transparencia del PNG y mantiene un margen de 12 dp dentro de la tarjeta. El destino reciente conserva su separador e icono suave.
- Búsqueda, confirmación y viaje comparten el color de panel de Inicio y los controles cuadrados redondeados. Viajes, Pagos, Perfil y el detalle usan un encabezado fijo con Sol/Luna y superficies del mismo sistema. Los registros de actividad se agrupan en filas con separadores. Conservan los contratos y navegación existentes.

- La comparación de la captura Android `89629.jpg` con la referencia `89528.png` reduce la altura mínima del panel contraído a 204 dp cuando hay espacio, acorta la búsqueda a 44 dp y deja un solo respaldo verde oscuro con simetría horizontal. Casa, Trabajo y Favoritos se agrupan en círculos de 44 dp separados 20 dp. Trabajo queda 3 dp más alto y Favoritos usa la estrella de la referencia. Pendiente contrastar el resultado en Android en los dos temas.
- En Inicio, Recentrar, Brújula y Capas usan esquinas de 12 dp y sombra. Sol/Luna usa una cápsula visible de 78 × 34 dp y conserva el área táctil de 44 dp de alto y la preferencia global.

- En `SVID_20261227_005857_1.mp4` se aprecian bordes verdes cortados a los lados de la tarjeta en Light y Dark. Se introdujeron una curva superior continua y sombras para la tarjeta, la búsqueda y los accesos. El panel y su respaldo usan máscaras PNG estáticas con los colores del tema.
- La tira sobre la navegación desaparece de Inicio. Los créditos completos quedan en Perfil → Acerca de Vima. El mapa base muestra los dos créditos requeridos durante cinco segundos al abrir Inicio, o hasta el primer toque en el mapa. Los estilos externos conservan su control nativo de atribución.
- Pulsar el botón de ubicación centra el GPS y aplica zoom 16 en Passenger y Driver. Passenger conserva su encuadre de ruta cuando el botón muestra «Recentrar ruta».
- Pendiente confirmar en Android la silueta, la separación al expandir y contraer y el contraste en ambos temas.

## Arranque y tarjeta desplegable Passenger · Android

- Validación del 27 de diciembre de 2026: 489/489 pruebas, TypeScript, lint, worklets, splash y diff-check correctos. El arnés de pruebas reutiliza la compilación de archivos idénticos dentro del proceso y conserva una instancia aislada por montaje.
- La restauración muestra marca, una línea de actividad y la etapa real. Sin espera decorativa. En arranque se divide el plazo de lectura de `GET /v1/auth/me` en dos intentos de 6 s, el segundo solo si vence la lectura del primero. No se repite el refresh ni se altera el almacenamiento. El video muestra el timeout, pero no permite atribuirlo a Railway o a una operación específica.
- Driver conserva la comprobación de acceso y la salida OFFLINE. El cambio de rol muestra el destino sin anunciar un logout. Perfil y actividad mantienen la barra mientras cargan. Al pasar a la confirmación desaparece la barra inmediatamente.
- Passenger productivo obtiene coordenadas actuales antes de resolver la dirección. La dirección es complementaria, se asocia a la posición observada y no cambia por sí sola la clave de cotización. Si el geocodificador tarda o falla, se conservan las coordenadas.
- Inicio usa dos posiciones en VimaRideSheet, con arrastre por la cabecera, botón accesible de expansión, scroll independiente, tarjeta separada de la barra y dos curvas verdes. El espacio inferior forma parte de la medición de arranque. El mapa conserva sus capas y la animación de pines y rutas. La ubicación usa el verde de Vima. Las etiquetas conservan su última distribución durante un movimiento breve de cámara y vuelven al selector si la proyección se demora más de 400 ms.
- Pendiente en Android físico medir arranque frío y caliente, primer GPS y cambio de rol. Revisar tarjeta, teclado, navegación, selección de alternativas, errores y recuperación en ambos temas y con movimiento reducido. El splash nativo del APK continúa intacto.

## Inicio Passenger · tarjeta flotante

- Publicado para Android en `product-access-preview`, runtime `0.0.3`, OTA `01a2b54b-f402-75c3-b9e3-2b8fd1421119`, código `a1e828e`. El paquete servido coincide con el export. Pasaron TypeScript, lint, worklets, splash e aislamiento. La suite reportó 484/486 y las dos pruebas adaptadas al acceso de recientes pasaron después de forma focal.
- Inicio usa la búsqueda clara, tres accesos circulares y un destino reciente con acceso a la lista completa. La barra Inicio, Viajes, Pagos y Perfil se comparte en las secciones de cuenta e historial, con pestaña activa y retorno al mapa existente.
- Se conserva el mapa vectorial sin capas decorativas añadidas durante el arranque. Pendiente comprobar geometría, acciones y modos claro/oscuro en Android físico.

## Inicio Passenger · Fondo suave

- La OTA correctiva Android `01a2b4dd-d448-7c1c-ada0-59f06f0e70cc` (`f603909`, runtime `0.0.3`, canal `product-access-preview`) elimina las capas de ilustración que se montaban al cargar Inicio. Pasaron 485/485 pruebas, TypeScript, lint, worklets, splash y aislamiento. El SHA-256 del paquete servido coincide con el export verificado. Pendiente confirmar apertura en el teléfono.
- Android `0.0.3` sobre `de83c4d`, OTA `01a2b411-0eb9-747b-b776-a106defd433c` en `product-access-preview`. El paquete de Expo coincidió por SHA-256 con el export Hermes de producción. Pasaron 485/485 pruebas, TypeScript, lint, worklets, splash y aislamiento. Se conservan el APK y el Gateway.
- Se retiraron el logo y la campana inactiva del mapa de Inicio. El control de tema queda arriba a la derecha. La búsqueda es una sola acción y los tres accesos usan el mismo fondo suave. Favoritos reúne también la edición de Casa y Trabajo.
- [Diseño y cartografía](design/DESIGN_SYSTEM_V2.md). Tras el cierre de Android mostrado en `SVID_20261226_151129_1.mp4`, se retiraron los símbolos dinámicos de Inicio y se conservó la paleta. La prueba automatizada verifica que al cargar el mapa no se agregan las capas ni las imágenes decorativas. La excepción nativa y la apertura en el teléfono quedan por confirmar.

## Primera prueba Android en dos teléfonos

- El primer alta real de Passenger con Google, la oferta, el PIN, el viaje, el cierre en efectivo y el historial aparecen en los videos. La prueba fue estacionaria. [Informe y cambios](ANDROID_FIRST_RIDE_2026_12_26.md).
- El primer Home usa su anclaje medido nativo. Google reintenta una vez únicamente el paso de preparación ante un fallo transitorio. Antes del PIN Passenger conserva Cancelar; durante el viaje solicita al conductor un cierre anticipado.
- Driver muestra el trazado y el destino de la cotización elegida durante el viaje. Passenger mantiene el acceso a todas las opciones de ruta aunque sus etiquetas coincidan. La base y el tráfico se distinguen con la paleta revisada en ambos temas. La ficha del Honda incluye una ilustración azul basada en la fotografía de referencia. Pendiente probar estos cambios y el seguimiento en marcha en dos Android.
- Gateway Railway `e926bfac-b72d-4ddc-84d1-e21da9a8dc5f` listo y OTA Android `01a2b309-fd2f-7d59-a3f2-0c1e2e71622d` publicada en `product-access-preview`, runtime `0.0.3`. Se verificaron el bytecode servido y la conservación de las dos cuentas y las 18 solicitudes previas.

## Piloto Driver y acceso Google

- La rama `codex/vima-driver-pilot-p1` integra Perfil Passenger ↔ Driver y la autoridad privada de D1–D3 con el almacén Google v2. Se mantienen V2, los controles del mapa, routing, tarifas y runtime Android `0.0.3`.
- La autorización de piloto compara el UUID aprobado en el servidor. Las pruebas locales con dos cuentas Google conservan la sesión de ambas y rechazan Driver en la segunda cuenta. El viaje automatizado incluye asignación, recogida, PIN, telemetría y efectivo.
- El Gateway aprobó la cuenta piloto existente el 26 de diciembre de 2026 para el Honda City 2020 azul marino. Se configuró el acceso administrativo privado, se relanzó el mismo artefacto y se verificó una sola aprobación durable y la conservación de las 16 solicitudes existentes. Pendiente abrir Driver y completar el primer viaje en dos Android. [Operación del piloto](DRIVER_GOOGLE_PILOT.md).

## Passenger — Viajes, Pagos y restauración

- Desde la navegación principal productiva se abren **Viajes** y **Pagos**. Viajes muestra solicitudes canceladas, sin conductor, por pagar y completadas. Pagos muestra el importe final y el estado del efectivo, con referencia cuando existe una incidencia registrada.
- `GET /v1/passenger/history?view=trips|cash` lee el historial durable por cuenta y capacidad Passenger. Devuelve hasta 20 registros ordenados por fecha con cursor, nombre de origen y destino y, si procede, el resumen del efectivo. El cliente separa las consultas por cuenta y sesión, y desmonta el detalle al expirar la sesión.
- «Restaurando tu sesión» centra el encabezado, el texto descriptivo y cada paso.
- «Confirmar ubicaciones» y «Elige tu ruta» centran los pines o el conjunto de recorridos en el área medida entre la cabecera y el panel. La cámara equilibra los márgenes y deja espacio a los controles flotantes. El resumen de tarifa deja de mostrar la leyenda de jerarquía vial. El crédito de OpenStreetMap está en Perfil, dentro de «Acerca de Vima», y se conserva la atribución propia del mapa.
- Suite completa de Viajes, Pagos y restauración 479/479. Export Android Hermes y aislamiento de fixtures/release aprobados para ese bloque. Tras el ajuste de cámara y atribución, 19 pruebas focales, TypeScript, lint y diff-check aprobados. La prueba visual en el teléfono sigue pendiente.
- Publicado el commit `ab9413d39c095df837c93cc629558ee3cf4de61f`. Gateway Railway `f9c5bb48-d31c-478d-ba63-7e448f1e8f50` con `/ready` 200, historial protegido con 401 sin sesión, las 16 solicitudes previas, las sesiones vigentes, la aprobación Driver y las tarifas preservadas. OTA Android `01a2b2cb-bbcb-7161-8661-9a3a95a07862` en `product-access-preview`, runtime `0.0.3`. El bytecode servido coincide con el export final verificado. QA físico pendiente.

## Design System V2 — estado local

- En `codex/vima-principal-roads-review-p1` @ `2484d52` se retiró el centrado general. V2 refina las alternativas de ruta Passenger, los avisos y el contraste, y añade acciones accesibles para los anclajes del panel Driver. La restauración Passenger cancela intentos al salir y descarta identidades de una sesión anterior.
- Suite 445/445. TypeScript, lint, worklets, splash, esquema MapLibre en ambos temas y aislamiento del bundle local Hermes Android PASS. Maestro validado como YAML; ejecución en dispositivo y revisión visual Android pendientes. Cambios locales sin publicación y sin dependencias nuevas.
- La autoridad D1–D3 sigue en el checkout principal. El primer viaje requiere integrar esas capacidades con el store Google vigente y el decodificador de valoraciones ausentes antes de aprobar al conductor. Alcance, fuentes, licencias y continuidad en [Design System V2](design/DESIGN_SYSTEM_V2.md).

- La columna de mapa queda anclada sobre el panel visible. De abajo hacia arriba incluye Capas, Recentrar con el localizador Vima, Brújula cuando hay giro y, en Passenger, Sol/Luna cuando hay espacio. El encuadre reserva sólo la franja derecha de controles. Suite del checkout Google 445/445 PASS, TypeScript, lint y worklets PASS. La validación visual en Android permanece pendiente.

## Passenger — comparación de rutas

- Bombatevi tiene un acceso vehicular confirmado en Carretera a Toxi que falta en los datos de TomTom. El Gateway envía ese acceso como preferido y conserva el acceso del boulevard como opción del proveedor para este POI verificado. La identidad, el pin y los lugares guardados se conservan. Orbis calcula los recorridos y las tarifas usan sus métricas. Con un punto público de El Jazmín, la ruta por Carretera a Toxi fue de 556 m y 126 s frente a 689 m y 161 s con el acceso anterior. Validación del trayecto exacto en el teléfono pendiente.
- Las OTA Android 01a29ef5 y 01a2a3b5 mostraron pantalla gris al confirmar las ubicaciones. Se reprodujo con el panel real: el alto provisional de 160 dp generaba un desplazamiento fuera del rango permitido y lanzaba «Invalid allowed sheet offsets for this state». El panel reserva el mínimo aprobado del 24 % hasta medir el contenido y ajusta la altura medida entre 24 % y 40 %. Las etiquetas se montan como controles de React Native encima del mapa. Las proyecta al asentarse la cámara y conserva «Cambiar ruta» si una etiqueta se superpone, queda fuera del área útil o falla la proyección. Los trazados siguen siendo los de las cotizaciones.
- En la revisión se encuadran sólo los dos pines usando la altura visible. «Recentrar ubicaciones» comparte la columna inferior derecha y vuelve a encuadrar los dos pines. El GPS queda disponible en Home. Repetición del recorrido en Android pendiente.
- La revisión muestra los pines de origen y destino. Tras confirmar, las alternativas aparecen con tiempo y tarifa sobre su trazado. El panel inferior tiene el resumen de la selección, acceso a avisos y la acción de solicitar. Se conserva la opción elegida hasta crear el viaje.
- Entre alternativas válidas se comparan autopistas, periféricos, avenidas y calles locales con la jerarquía vial de toda la zona operativa de Atlacomulco. Si la cobertura de las clases no permite comparar, se conservan las opciones del proveedor con su información de autopistas. Los límites combinan distancia y ETA con tráfico. Un ahorro de al menos 15% en distancia admite hasta tres minutos adicionales. Una ruta con aviso de cierre no sube en el orden. La clasificación se calcula localmente en el Gateway con el [extracto vial](../gateway/data/README.md).

- Passenger productivo compara hasta tres recorridos de TomTom con tiempo con tráfico, distancia, tarifa estimada y avisos viales disponibles. El panel destaca el menor tiempo y la menor tarifa cuando hay una sola opción que cumple el criterio.
- El Gateway cotiza cada opción con las tarifas vigentes y guarda la opción elegida en el viaje. Si TomTom rechaza la petición de alternativas por formato, vuelve a la ruta única. Un límite de cuota no dispara otra consulta.
- El APK Android con Google usa runtime 0.0.3 y canal product-access-preview. Publicación coordinada con el Gateway productivo de Railway. La prueba física del comparador sigue pendiente para el resto de recorridos.

## Passenger P1 — versión y zoom QA 57021, preparación OTA 2026-10-15

- Base real d7c9cbc, OTA de referencia 01a140b9-9aca-783d-90ef-6e927f761971.
  Sin cambios tracked previos; dos logs QA ajenos preservados. Publicación
  autorizada: commit/push y OTA Android sólo product-access-preview, environment
  production, runtime 0.0.2; sin Railway, APK ni cambios en otros canales.
- Video 57021.mp4 inspeccionado: exceso de alejamiento en CONFIRM y escalas
  adicionales entre fases. Causas reproducidas: márgenes acumulativos, token por
  nombre de fase y layout listo antes del footprint visible final del sheet.
- CONFIRM/REQUESTING/MATCHING combinan holguras por máximo, contando chrome/panel
  una sola vez, y sólo repiten fit por ruta/viewport real o Recentrar. El mínimo
  inferior 28 de confirmación queda incluido, no sumado a otros 28. Reviewing,
  pan manual, bounds completos, Reduced Motion y Camera compartida conservados.
- Perfil termina en «Acerca de Vima»: versión del binario desde config embebida
  nativa y updateId realmente ejecutado desde Expo Updates. Embedded, desarrollo
  y ausencia de datos explícitos; sin afirmar «última versión» ni consultar OTA.
- Detalle, evidencia y checklist: [PASSENGER_CAMERA_VERSION_QA_57021.md](PASSENGER_CAMERA_VERSION_QA_57021.md).
  Suite completa 423/423 PASS; focales cámara/versión 4/4 y confirmación 2/2 PASS.
  TypeScript, lint, worklets, fixture isolation y diff-check PASS.
  Validaciones repetidas para publicación: 423/423 PASS, TypeScript, lint,
  worklets, splash, fixture isolation y diff-check PASS.
  Android físico PENDIENTE. La publicación usa el export Android validado con
  caché limpia, sin recompilar al subirlo, y compara su hash con el bundle servido.
  Export EAS production: Hermes Android/iOS y aislamiento release/QA PASS.
  HTTPS productivo exacto verificado en productAuthClient de ambos bytecodes,
  sin destinos sintéticos; Perfil incluido. SHA-256 Android:
  wZCBq1x3u9S9iFYPoVMg2q1qPThsrr4jmKADgN3TJ9Q.
- Sin cambios en auth, backend, TomTom/routing fast, tarifas, matching/lifecycle,
  Driver, navegación, scroll Home, dependencias ni configuración nativa.

## Passenger P1 — encuadre y Home QA 56972, preparación OTA 2026-10-15

- Base real/publicada e8896a4, árbol tracked limpio al inicio, dos logs QA
  preservados. Video Downloads/56972.mp4 inspeccionado. Publicación autorizada:
  commit/push y OTA Android sólo product-access-preview, production, runtime 0.0.2.
- Causa: al entrar en MATCHING se perdía el fit protegido y reaparecía el target
  genérico; el token previo ignoraba cambios de altura y Recenter sólo centraba GPS.
- CONFIRM/requesting/MATCHING usan la ruta completa y una intención por fase/
  geometría estable medida, con 28 dp fuera del artwork de pines. Confirm conserva
  su +28 dp óptico; matching no lo hereda. Se suprime el target automático genérico.
- Pan manual suspende nuevos fits; «Recentrar ruta» recupera el encuadre con la
  medición actual. Sin refits por GPS/rerenders, sin padding imposible al renderer,
  sin cambios en Camera compartida, ruta, precios ni backend.
- Guardados: tres botones de 44 dp, radio 16, gap 8, tintes del theme y level1
  individuales. Mismos handlers/IDs/persistencia. Matching deja un título en panel;
  Cancelar reutiliza el botón existente con bodyMedium 16 dp.
- Scroll Home verificado por el usuario: no se cambia su implementación, hit
  testing, arbitraje, Home 50%, safe areas ni bottom nav. Light/Dark equivalentes.
- Detalle/pruebas/checklist: [PASSENGER_ROUTE_HOME_QA_56972.md](PASSENGER_ROUTE_HOME_QA_56972.md).
  Suite 419/419 PASS; focales 7/7 y comprobación nativa final 2/2 PASS.
  TypeScript, lint, worklets, splash, fixture isolation y diff-check PASS.
  Validaciones repetidas para publicación: 419/419 PASS, TypeScript, lint,
  worklets, splash, fixture isolation y diff-check PASS.
  Export limpio EAS production: Hermes Android/iOS y aislamiento release/QA PASS.
  productAuthClient carga exactamente el HTTPS productivo en ambos bytecodes,
  sin destinos .invalid. SHA-256 Android:
  zuSt7yHxWzhSKWqN29fV2psmR0Bq0FlCaHOorxEfA2U.
  La publicación usa ese bundle Android sin recompilarlo.
  QA Android físico de estos cambios PENDIENTE.
- Sin APK, Railway, cambios en otros canales, dependencias ni cambios nativos.

## QA 56953: restauración, borrador y scroll — preparación OTA 2026-10-15

- Base real 3afef0d, logs QA intactos. Video 56953.mp4 inspeccionado. Tras las dos
  rondas locales se autoriza commit/push y OTA Android sólo product-access-preview,
  environment production, runtime 0.0.2. Sin Gateway, APK ni cambios nativos.
- Restauración: demostrado timeout de HEAD frente a éxito con iguales latencias
  por fase; se retira presupuesto UI duplicado y se inicia deadline HTTP después
  de obtener credencial. Límites storage/refresh/red intactos, cancelación y fences
  de logout preservados. Sin RootProviders ni backend nuevo.
- Borrador tras cancelar/expirar/editar cotiza aunque confirming=false; cubre
  snapshots sin metadata opcional que cambian queryKey. Sin cambios de renderer,
  route-fit, cámara, métricas/tarifas ni routing fast.
- Scroll Home: superficie nativa táctil y acotada, nested scrolling, pan de header
  desactivado sólo en Home compacto; wrappers transparentes y geometría intactos.
- Vima Local visible oculta por decisión aprobada; catálogo/Plaza/normalización
  intactos. Resolución local corregida: sólo ID exacto y verified del catálogo,
  independiente de elecciones TomTom, con cancelación/cierre de búsqueda externa.
  Los resultados locales permanecen en búsqueda normal; Populares también puede
  resolverlos sin cambiar su presentación. IDs/guardados y validación externa intactos.
- Evidencia y checklist: [PASSENGER_QA_56953.md](PASSENGER_QA_56953.md).
  QA físico de estas correcciones PENDIENTE.
- Validación final con resolución local: suite 415/415 y focales nuevos 3/3;
  comparación timeout HEAD/actual previa 2/2. TypeScript, lint, worklets, splash,
  fixture isolation y diff-check PASS.
  Validaciones repetidas para publicación: 415/415, TypeScript, lint, worklets,
  splash, fixture isolation y diff-check PASS.
  Exportación limpia EAS production: Hermes Android/iOS e aislamiento release PASS.
  La constante exacta de productAuthClient carga el HTTPS productivo, sin .invalid.
  SHA-256 Android: Bz5y1M0g4EBIgm-wHt7LSg2eVNN7tXLCmkKIrSoekaA.
  La publicación autorizada sube ese bundle comprobado sin volver a compilarlo.
  Sin cambios en QA/otros canales, tarifas, routing fast ni capacidades Driver.
  No hay validación física nueva.

## Preparación de publicación geoespacial — 2026-10-15

- Publicación coordinada autorizada: Gateway product-preview con catálogo/ranking
  compartidos y OTA Android product-access-preview, environment production,
  runtime 0.0.2. API compatible; sin cambios nativos, tarifas ni routeType (fast).
- Se completa protección de Recientes/Favoritos/slots previos: coordenada corregida
  al leer sólo las identidades verificadas de Plaza, conservando ID, metadata,
  eliminación y storage original sin migración. Comercios independientes intactos.
- Se verifica volumen /data y hashes antes/después del despliegue, sin modificar
  credenciales ni sesiones/viajes. QA físico sigue PENDIENTE. No modificar Vima-QA.
- Validación de preparación: 407/407 suite completa, TypeScript, lint, worklets,
  splash y aislamiento de fixtures PASS, incluida la reparación de storage previo.

## Passenger: identidad geoespacial y recotización — local 2026-10-15

- Orbis real confirma dos fichas Plaza Atlacomulco con misma calle/número:
  una junto al catálogo y otra desplazada 6,07 km. Se enlazan exclusivamente las
  dos referencias auditadas al registro local [-99.88795, 19.79021]; ranking y
  decoder-compatible identity eliminan duplicados vinculados, sin fusionar tiendas.
- Reproducción antes del fix: cancelar → buscar de nuevo el mismo destino sólo
  llamaba quote una vez y conservaba una identidad de ruta ya encuadrada. Cada nueva
  selección ahora tiene revisión/operación de cotización propia; reintentos mantienen
  su operación. Snapshots ajenos o sin geometría fallan cerrado, con carga/error y
  recuperación. No hay cambios de Camera, RouteLayer ni algoritmo de route-fit.
- Comparación live fast/short de cinco trayectos completada; retorno Plaza → Centro
  reduce 4,874 a 2,802 km con +64 s usando short. No se cambia política global,
  tarifas ni servidor desplegado. Evidencia, límites y QA en
  [PASSENGER_GEOSPATIAL_QA.md](PASSENGER_GEOSPATIAL_QA.md).
- Cambios sólo locales, sin commit/push/Railway/OTA/build. QA físico Android
  PENDIENTE. Auth/Driver/matching/lifecycle conservados; logs QA intactos.
- Validación final: 406/406 suite completa (incluye gateway, matching, lifecycle,
  auth y mapas), ocho regresiones focales, TypeScript, lint, worklets, splash,
  aislamiento de fixtures y git diff --check PASS. Sin dependencias/cambios nativos.

## Corrección de conectividad de la OTA — 2026-10-14

- Demostrado en bytecode publicado: productAuthClient inlineó
  `https://product.example.invalid` desde transformaciones Metro antiguas,
  aunque EAS production y el APK usan el HTTPS productivo correcto.
- Exportación release ahora limpia caché; aislamiento bloquea esos valores de
  validación aunque el host correcto también aparezca. Se retira el CTA engañoso
  «Ya tengo sesión · Continuar»; acceso existente sigue por teléfono/OTP.
- No tocar SecureStore/datos, Railway ni QA; corrección compatible runtime 0.0.2.
  Evidencia y procedimiento en [PRODUCT_PREVIEW_CONNECTIVITY_FIX.md](PRODUCT_PREVIEW_CONNECTIVITY_FIX.md).

## Preparación OTA Android para QA físico — 2026-10-14

- Publicación autorizada exclusivamente al canal/rama EAS `product-access-preview`,
  environment `production`, runtime `0.0.2` compatible con APK
  `930e649e-6cfc-45bb-9488-af26ed35ed13`. Sin diferencias nativas/dependencias
  ni contratos servidor respecto de `d7356734`; sólo JS, pruebas y documentación.
- No cambiar canales `qa`/`production`, Railway ni APK. El commit de esta ronda
  entrega las correcciones para comprobarlas físicamente, no las declara verificadas.
- Pendiente físico: contraste/logo Dark, OTP/pegado/autofill, primer Home,
  cancelación, favoritos persistentes y offline/reconexión. El límite de búsqueda
  y la ausencia de Driver productivo siguen vigentes.

## Primer QA product-preview — correcciones locales 2026-10-14

- OTP mantiene una sola entrada nativa, oculta por opacity para evitar spans
  Android sobre las casillas; pegado normalizado a seis dígitos y autofill vigentes.
- Formulario de acceso/OTP alineado arriba, sin centrado flexible excesivo;
  se preserva el arreglo local del logo transparente y el layout de cuenta.
- Copy de matching sin garantía de asignación, límite derivado de la política
  real y sin Programar vacío en producto. Sin cambios de matching/backend.
- Favoritos y Casa/Trabajo auditados: persistencia local SQLite real, intacta.
  Home/mapa/bootstrap sin cambios especulativos; falta el video para ese tramo.
- Detalle y QA pendiente en [PRODUCT_PREVIEW_FIRST_QA.md](PRODUCT_PREVIEW_FIRST_QA.md).
  Cambios locales sin publicar; el APK desplegado continúa en `d7356734`.
- Validación fresca: 396/396 pruebas, TypeScript, lint, worklets y diff-check PASS.

## Logo de acceso sin tarjeta blanca — corrección local 2026-10-14

- `AccessFrame` elimina exclusivamente el fondo blanco de `darkBrand`. El maestro
  `vima_header_lockup_final.png` ya contiene alpha real; no se cambian asset,
  medidas 140×44, padding 8, alineación ni lógica de acceso/cuenta.
- No existe en el repo una variante maestra final con wordmark claro. Se conserva
  el branding oficial sin recolorear ni generar otra versión; contraste del
  wordmark oscuro y resultado Android light/dark pendientes de QA físico.
- Sin commit, push, build, Railway ni OTA para esta corrección.

## Product-preview desplegado — 2026-10-14

- Checkpoint publicado y usado: `d7356734f27bf17ec34dce73d2345319dcbb9607`,
  rama `codex/product-phone-auth-p1-1`. Las entradas anteriores que describen
  estos bloques como locales/no desplegados son históricas.
- Railway independiente `Vima-Product-Preview`: servicio `vima-gateway-product`,
  HTTPS `https://vima-gateway-product-production.up.railway.app`, Node 22.23.3,
  una réplica, modo `local`, proveedor `twilio`, `/ready` HTTP 200.
- Volumen `/data`; auth/runtime `/data/product`; tarifas aprobadas externas
  `/data/config/pricing.json`. Provisión atómica inicial sin copiar identidades
  ni viajes QA. Comando final `node --experimental-strip-types gateway/main.ts`;
  retirada la variable temporal de provisión. Nunca se sustituyó `/ready` por `/health`.
- Tras redeploy, hashes de `auth-v1.json` y tarifas idénticos y `/ready` 200.
  `/v1/auth/me` sin sesión devuelve 401. Se conservó el secreto estable en
  la carpeta privada de credenciales y Railway, fuera de Git.
- Verify Service real confirma `CodeLength=6`. SMS autorizado recibido y OTP
  verificado mediante el Gateway: `registration_required`. No se creó un perfil
  ficticio ni se habilitó Driver. Registro con nombre y sesión desde Android pendientes.
- EAS production configurado con HTTPS productivo y mapas aprobados; estilo
  HTTPS disponible (HTTP 200, versión 8, 55 capas). Perfil `product-preview`,
  canal exclusivo `product-access-preview`, distribución interna APK, firma existente.
  Build `930e649e-6cfc-45bb-9488-af26ed35ed13` FINISHED, SHA confirmado por EAS;
  [APK interno](https://expo.dev/artifacts/eas/iNLW4Cq5ZmzUaovrM71R4oh0RztvBji5HaMx03ddNv4.apk).
  No OTA, cambios al canal QA ni cambios de código.
- `Vima-QA`, herramientas QA y ambos logs locales permanecen intactos.
  QA físico del APK y viaje completo productivo siguen PENDIENTES; Driver de
  producto requiere la aprobación/capacidad y perfil aún no implementados.
- Verificación fresca: suite completa 393/393 (servidores loopback permitidos,
  concurrencia 2), TypeScript, lint, worklets, splash, fixture isolation y
  diff-check PASS. La ejecución inicial restringida se interrumpió y sustituyó
  por esta ejecución completa; no se modificaron tests ni cobertura. Expo Doctor
  20/21: nueve patches SDK 57 disponibles; dependencias intactas para preservar SHA.
- Twilio Account Trial activo; no bloqueó el SMS ni su verificación autorizada.
  Pendiente físico: instalar APK sin Metro/USB, registro con nombre o acceso de
  cuenta existente, persistencia de sesión, logout/reapertura, temas, mapa y offline.

## Acceso productivo Passenger — bloqueos integrados corregidos 2026-10-14

- Mismo checkout `codex/product-phone-auth-p1-1`, HEAD `2c9018f4`; auth P1.1,
  mapas operativos, Passenger/Driver visuales y ambos logs locales preservados.
  Estos cambios siguen locales; HEAD no identifica el bundle implementado.
- Se corrige el deadline de 12 s que abortaba el long-poll válido de 25 s:
  presupuesto por operación, matching `/changes` 30 s, cancelación vigente.
- Sesión revocada/refresh definitivamente rechazado publica invalidación,
  desmonta Passenger protegido, limpia credenciales/cache y vuelve a OTP.
  Red transitoria conserva sesión. Segundo 401 tras refresh termina cerrado;
  refresh concurrente sigue single-flight. Respuestas antiguas exitosas tampoco
  atraviesan un cambio de cuenta. Logout bloquea aceptación concurrente de otra.
- SecureStore tiene plazo de 8 s; timeout libera UI, nunca la cola nativa aún
  pendiente. Quarantine/cleanup impiden sobrescritura tardía y restaurar una
  generación revocada. Error de borrado no se declara logout completo.
- `EXPO_PUBLIC_VIMA_AUTH_MODE=product` abre las pantallas OTP existentes incluso
  en APK interno; cierra rutas QA/DEV con tokens, sin selector ni fallback.
  `product-preview` prepara APK productivo interno en canal independiente,
  manteniendo canales/identificadores QA y producción. No se ejecutó build.
- Compatibilidad acotada: thumbnails usan únicamente headers de producto para
  media del mismo Gateway en modo product, sin leer tokens QA; logout retira esa
  imagen autenticada. Resolver, media aprobada, dimensiones y fallback conservados.
- Driver de producto sigue pendiente: no se conceden capacidades ni se mezcla
  autoridad QA. Propuesta mínima administrativa y dependencias, configuración
  Railway y pasos Android sin USB/Metro en [PRODUCT_ACCESS_ROLLOUT.md](PRODUCT_ACCESS_ROLLOUT.md).
- Sin cambios en backend, matching/lifecycle autoritativos, pricing, mapas,
  route-fit, sedán, Camera, heading ni movimiento. Sin dependencias/código nativo.
  Sin commit/push, Railway, EAS Build ni OTA. SMS/Android físico **PENDIENTES**.
- Validación final: nuevas regresiones de integración **12/12** (focal con media
  **17/17**), suite completa **393/393**, TypeScript y lint PASS. Worklets,
  MapLibre/schema (suite), splash, fixture isolation y export Hermes Android/iOS
  PASS. Ambos bundles pasan aislamiento server/pricing/paths y contienen sesión
  de producto sin `LiveAccountGate` ni namespace de credenciales QA. Los exports
  usan URLs sintéticas y no leen dotenv. Hashes verifican mapas/Driver/Gateway,
  DECISIONS y ambos logs QA conservados salvo documentación Gateway de esta ronda.

## Acceso/cuenta P1 — reanudación auditada 2026-10-14

- Se auditaron checkout/diff y productSession/AccessSurface/accessModel. La UI,
  rutas, OTP, registro, cooldown, cuenta/ajustes y recuperación ya estaban
  implementados; no se reconstruyen ni se reaplica la referencia.
- Se cerró una carrera reproducida: refresh antiguo después de logout podía
  reescribir SecureStore. Generación local de auth + serialización invalidan
  respuestas obsoletas; 401 de una cuenta anterior no refresca/borra la nueva.
  Expiración real actual sigue devolviendo sesión ausente. No cambia el backend
  P1.1, sus contratos/capacidades, ni la autenticación QA.
- AccessSurface/accessModel sin cambios. Sólo productSession, regresiones y docs
  se modifican; mapas, matching/lifecycle, Passenger/Driver y logs QA conservados.
  Detalle en [ACCESS_ACCOUNT_P1.md](ACCESS_ACCOUNT_P1.md).
- Focales **26/26**, suite completa **381/381**, TypeScript, lint, worklets,
  splash y diff-check PASS. Hashes confirman src/Gateway/logs preservados salvo
  el cliente productSession. SMS real y Android físico
  **PENDIENTES**. Sin contratos nuevos, dependencias o cambios nativos; sin
  commit/push, Railway ni OTA.

## Driver P1 — presentación local sobre mapas operativos

- Checkout y pendientes de auth/acceso/Passenger preservados. Se aplica el tablero
  Driver correcto con componentes/tokens existentes: títulos compactos, copy,
  GPS/red semánticos, Conectarme/Desconectarme reales, oferta legible sin scroll y
  recogida/ETA agrupadas. Sin afirmación de accuracy ausente en el contrato.
- Cuenta local de consulta desde estados compactos: nombre/iniciales y vehículo
  del perfil autorizado, tema persistente global y estado Reduced Motion. Regresa
  sin desmontar mapa/sheet; se cierra ante oferta/fase nueva. No hay cuenta/nav
  que tape operación durante OFFER/viaje. QA tools y autoridad Driver conservados.
- Proporciones/snaps/viewport/Camera, sedán, rutas, ubicación, matching, lifecycle,
  PIN, idempotencia, journal offline, settlement y backend intactos. Sin permisos
  Driver nuevos, ganancias/documentos/fotos/teléfonos/historial ficticios.
- Archivos, límites y diferencias en [DRIVER_VISUAL_P1.md](DRIVER_VISUAL_P1.md).
  Focales de presentación/viewport **18/18**, suite **377/377**, TypeScript, lint,
  worklets, schema MapLibre, splash y diff-check PASS. Hermes Android/iOS e
  aislamiento fixture/server/pricing/paths/credenciales PASS.
  Android físico **PENDIENTE**.
  Sin commit/push, despliegue, dependencias ni cambios nativos.

## Passenger P1 — tablero de viaje, implementación local 2026-10-13

- Auth/acceso P1.1 y mapas operativos pendientes conservados en el mismo checkout.
  [PASSENGER_VISUAL_P1.md](PASSENGER_VISUAL_P1.md) detalla superficies, archivos,
  preservación y diferencias justificadas del tablero aprobado.
- Home/Search correctos reutilizados: estado vacío de recientes y énfasis visual
  del primer resultado sin modificar orden/selección. Confirmación añade ficha
  real del destino con media/fallback; campos, métricas, unpriced y CTA conservados.
- Recogida/viaje/pago tienen título y contexto reales; PIN visible pre-inicio.
  Cierre independiente del panel del conductor: settlement real, cero metros
  válido y regreso Home existente. Fin anticipado no afirma llegada al destino.
  Cancelación/expiración conservan el flow con aviso de estado.
- Comunicación sin implementación queda disabled por capacidad de host; sin
  llamadas/alertas ficticias, fotos, notas, rating de viaje, pagos nuevos o historial.
  MapLibre/sedán, camera/route-fit, sesión, contratos, Motion/Reduced Motion,
  matching/lifecycle/pricing/backend intactos. Sin dependencias ni cambio nativo.
- Focales nuevos **3/3**, suite completa **374/374**, TypeScript, lint, worklets,
  schema MapLibre (suite), splash, Hermes Android/iOS, aislamiento fixture/
  server/pricing/paths/credenciales y `git diff --check` PASS.
  Android físico **PENDIENTE**. Sin commit, push ni despliegue.

## Acceso y cuenta Vima P1 — dirección visual local 2026-10-13

- Misma rama `codex/product-phone-auth-p1-1` y HEAD `2c9018f4`; se conserva la
  implementación P1.1 y la corrección operativa de mapas sin commit previa.
  Detalle, archivos y límites reales en [ACCESS_ACCOUNT_P1.md](ACCESS_ACCOUNT_P1.md).
- Tablero aprobado aplicado a acceso + cuenta usando assets maestros, tokens,
  Inter/Material Symbols, Light/Dark persistente, safe areas, teclado/scroll y
  Motion/Reduced Motion existentes. Arranque reutiliza el progreso de fonts/theme
  y lockup aprobado. Sin recrear paisaje/foto ni reinstalar Glass global; wash
  puntual de las cards de acceso/cuenta, sin blur nativo.
- México +52; OTP de seis dígitos/autofill, reenvío 60 s, expiración real, errores
  recuperables, back/cancelación y nombre obligatorio para nuevas cuentas.
  Sesión existente continúa al Passenger real: cuenta/identidad/solicitud activa
  terminan antes de mostrar Home. No se duplica la recuperación de viaje.
- Perfil productivo muestra nombre e iniciales auténticos, apariencia global,
  estado de Reduced Motion y logout confirmado. Offline informa cierre local
  sin confirmación server; fallo SecureStore permite retry sin declarar éxito.
  Cancelación/timeout no borran credenciales válidas ni aceptan respuestas tardías.
- Sin contrato para teléfono en `/me`, foto, edición posterior del nombre,
  pagos/soporte ni enrolamiento Driver: no se simulan. Cuenta nueva sigue siendo
  sólo Passenger. Twilio Service necesita seis dígitos; SMS real no verificado.
  LiveAccountGate/QA permanecen separados; Perfil QA no se habilita.
- Sin cambios de Gateway, matching, lifecycle, settlement, mapas/cámara/route-fit,
  dependencias o configuración nativa. Focales **15/15**, suite **371/371**,
  TypeScript/lint, worklets, MapLibre, splash, Hermes Android/iOS e isolation PASS.
  Doctor del mismo checkout **20/21** por nueve patches SDK 57; no se actualizan.
- Sin commit/push, Railway, OTA ni EAS Build. QA Android físico/SMS **PENDIENTE**;
  esta ronda JS no requiere nuevo Development Build.

## Autenticación productiva OTP P1.1 — implementación local 2026-10-11

Base auditada: `codex/approved-vehicle-sprite-p0` @
`2c9018f4b8b34453bed2296f25cb4a8cc540f757`. El trabajo se desarrolla en
`codex/product-phone-auth-p1-1`; aún no se publica ni se despliega.

- Se incorporó OTP passwordless mexicano con adapter Twilio Verify SMS y modo
  simulado inyectable para pruebas. Un teléfono conocido inicia sesión; uno nuevo
  debe verificar OTP y proporcionar nombre obligatorio. La capacidad creada es
  sólo `passenger`; no existe enrolamiento/aprobación Driver ni carga de fotos.
- Gateway expone los seis endpoints exactos definidos: OTP start/verify,
  register, refresh, logout y me. Sólo start/verify/register/refresh omiten
  bearer; logout/me validan access token. La autenticación QA de
  `createAuthConfig` permanece en modo QA/local y `LiveAccountGate` no cambia.
  Al habilitar Twilio en producción se desactiva la autoridad QA estática.
- `auth-v1.json` guarda identidad sin teléfono en claro (HMAC), hashes de tokens,
  desafíos acotados y capacidades versionadas. Las escrituras se serializan y
  reemplazan con archivo temporal + rename atómico. Access/refresh tokens se
  conservan sólo en el SecureStore de producto `vima.product-session.v1`, distinto
  de `vima.session-credential` QA. Se rota refresh, revoca logout y se recupera
  sesión aún refrescable al volver a abrir la app.
- Producción navega `/` → `/auth` → `/passenger`; QA y DEV conservan sus rutas.
  Passenger reutiliza `PassengerScreen`, el gateway y la recuperación autoritativa
  de solicitud activa. El mapa se extrae a un módulo compartido sin cambiar su
  composición/configuración.
- Tests focales cubren onboarding/login, persistencia/reinicio, límites OTP,
  tokens rotatorios/revocables, separación QA/producto, autorización de
  capacidades, rutas exactas y transporte/errores de sesión. El test focal quedó
  en **9/9 PASS**; suite completa **352/352 PASS**; TypeScript y lint PASS;
  Gateway **89/89 PASS**. `check:worklets`, `check:fixture-isolation`,
  `check:splash`, export Hermes Android/iOS y `check:release-isolation` pasaron.
  Expo Doctor completó **20/21**: el chequeo de schema que requiere Expo API
  falló por red (`ENOTFOUND exp.host`); no se actualizaron dependencias.
- Pendiente para habilitar live: configurar externamente `VIMA_PRODUCT_AUTH_PROVIDER=twilio`,
  `VIMA_PRODUCT_AUTH_SECRET` (32+ caracteres aleatorios), `TWILIO_ACCOUNT_SID`,
  `TWILIO_VERIFY_SERVICE_SID`, `TWILIO_AUTH_TOKEN`, volumen persistente y URL HTTPS
  de API en la app. Ninguna clave se incorpora al repositorio. No se probó SMS real,
  no se desplegó Railway y no se publicó OTA. QA físico queda pendiente.

## Mapas operativos Passenger/Driver P1 — corrección local 2026-10-13

- Base real `2c9018f4`, mismo checkout con auth P1.1 preservada. Detalle de causas,
  contratos, distribución y QA en [OPERATIONAL_MAPS_P1.md](OPERATIONAL_MAPS_P1.md).
- Primer layout Passenger: relectura al recibir el frame real; sheet persistente
  fuera de layout hasta tener geometría y primer snap directo. Home, snaps finales,
  medidas, safe areas y reviewing/confirm route-fit conservados.
- Los clips sí muestran el sedán Passenger. Se corrige el encuadre de entrada con
  coordenada fresca real, sin refit por cada muestra ni cambiar asset/heading/motion.
  ASSIGNED puede presentar su ruta real tras reapertura sin quote local; no se usa
  la ruta de recogida como navegación en IN_PROGRESS. No se modifica telemetría.
- Driver: mapa/panel overlay persistentes y frame medido; AVAILABLE 64% mapa,
  OFFER 53%, ASSIGNED 72% (panel 28–52%) e IN_PROGRESS 77% (23–48%). Mínimo medido
  protege acciones/error/PIN. Operación principal fija y secundarios expandibles;
  OFFER conserva Aceptar/Rechazar sin scroll. Cámara/controles usan footprint real.
- Chrome Driver reutiliza logo, tema, notificaciones disabled, recenter, brújula y
  Capas. Pan manual y Reduced Motion conservados. Selector QA removido del viewport
  normal; cuenta/mode disponibles por ruta interna QA y DevMenu.
- Sin cambios en Gateway/auth productiva, matching, lifecycle, PIN, settlement,
  pricing, Camera compartida, route-fit Passenger, sedán, assets o dependencias nativas.
  Sin commit/push, despliegue Railway, OTA ni EAS Build. QA Android físico **PENDIENTE**.
- Validaciones: suite completa **358/358 PASS**, Gateway/matching/pricing **89/89**,
  TypeScript, lint, worklets, schema MapLibre, fixture/splash, export Hermes Android/
  iOS y release isolation PASS. Expo Doctor **20/21** por nueve patches SDK 57
  actualmente recomendados (sin actualizar dependencias ni relajar checks).

Historial previo actualizado 2026-10-10 en `codex/approved-vehicle-sprite-p0`,
desde `codex/sedan-fino-passenger-theme-p0` @ `dda9d62ffc363a2fbb28c181119a80e308ed6a72`.
Sin merge a main.

Las secciones de implementación son cronológicas; los ajustes más recientes
sustituyen los valores visuales descritos en las secciones anteriores.

## IMPLEMENTADO

### Sprite definitivo desde la imagen aprobada — 2026-10-10

- HEAD inspeccionado y trabajo ajeno preservado. Se sustituye el sedán dibujado
  anteriormente por el PNG cenital aprobado, conservado sin modificaciones como
  `assets/driver/vehicle-approved-source.png` (1024×1536). Preparación documentada
  en `assets/driver/VEHICLE.md`: recorte del alpha útil, padding simétrico y resize
  proporcional. Sin redibujar, generar una variante dark ni modificar colores.
- Exportes transparentes 30×50, 60×100 y 90×150 px para 1x/2x/3x. A `icon-size=1`,
  silueta ~20.91×46.09 dp dentro del canvas 30×50 dp: se preserva la proporción
  original estrecha en vez de deformarla hasta 30 dp de ancho. Anchor central y
  frente hacia norte intactos. Revisión visual de los exportes sobre fondos claro
  y oscuro realizada; no equivale a QA de MapLibre en Android físico.
- `Images` registra el mismo PNG bajo ambos nombres light/dark existentes.
  Driver y Passenger asignado siguen usando `VehicleMarker`; se retiran los seis
  SVG/PNG anteriores sin consumidores. El original de alta resolución no se importa
  en la app. No cambian halo one-shot separado, Layers, AnimatedSource, ausencia
  de feature sin location, heading, interpolación, timestamps ni Reduced Motion.
- Sin cambios de backend, telemetría, matching, lifecycle, auth, pricing, Camera,
  route-fit, shell ni Sol/Luna. Sin dependencias/configuración nativa: compatible
  con OTA, sin nuevo Development Build. Sin publicación OTA/Railway ni merge main.
- Validación final: TypeScript, lint, suite completa **343/343**, worklets y schema
  MapLibre (tests Driver/Passenger) PASS. Regresiones de worklet autosuficiente,
  Layers normales, source vacío sin location, rumbo/movimiento/frescura y Reduced
  Motion conservadas. Hash del original, alpha/footprint centrado y registro
  compartido cubiertos. Export Hermes Android/iOS y aislamiento fixture/server/
  pricing/paths/credenciales/QA PASS. Comparación de hashes confirma los tres PNG
  derivados incluidos en el bundle y el original excluido. Expo Doctor no se
  repitió en esta ronda de assets; resultado previo 20/21 por patches SDK 57.
- QA Android físico **PENDIENTE**: comprobar sprite pequeño/completo en light/dark
  y ambos roles, sin base pesada; al recibir location real aparece en la posición
  autoritativa y conserva rumbo al desplazarse/girar el mapa. Reabrir/reconectar y
  repetir con Reduced Motion; sin location no debe aparecer automóvil.

### Sedán fino A y Sol/Luna Passenger — 2026-10-10

- El usuario reporta posición/heading reales funcionando en Android. Esta ronda
  conserva ese comportamiento y cambia únicamente artwork/escala visual y chrome
  de tema Passenger. Sin cambios backend, contratos, lifecycle, matching, login,
  Camera, route-fit, mapa, sheet, bottom nav ni cálculos de movimiento/rumbo.
- Los SVG existentes y sus PNG 1x/@3x ahora representan el sedán fino aprobado:
  canvas 36×54 dp, silueta aproximada 30×46 dp, carrocería blanca/gris clara,
  cristales graphite, acento verde mínimo y pilotos rojos pequeños. Sin V en techo,
  badge ni base opaca. Light/dark tienen exactamente la misma geometría; dark sólo
  refuerza el contorno. Frente norte y anchor central explícito, sin cambiar heading.
  Driver y Passenger asignado conservan el mismo renderer y assets compartidos.
- Halo separado de adquisición: diámetro 58→64 dp, opacity 0.05→0; conserva el
  one-shot existente y desaparece con Reduced Motion. AnimatedSource sigue siendo
  la única frontera animada MapLibre; ningún Layer animado ni React por frame.
- Passenger reutiliza `VimaThemeToggle` y la preferencia persistente global que ya
  usa Driver: Luna en light, Sol en dark. Columna: Notificaciones (posición intacta),
  Sol/Luna 40×40, brújula 40×40 cuando corresponde, Capas 44×44; gap interno 8 dp.
  Capas mantiene su ancla inferior, superficie, acciones y cierre sincronizado.
  Sólo se amplía el chequeo de espacio libre para admitir el control adicional;
  no se cambian mediciones del mapa/sheet ni padding de Camera. Driver conserva
  su brújula de 44 dp. No se duplica la preferencia ni se modifica su persistencia.
- Regresiones: geometría/paridad de assets, schema de las capas y halo; orden y
  medidas del chrome Passenger; toggle compartido con RootProviders real, cambio
  inmediato entre roles, persistencia tras reapertura, source sin remount y ambas
  políticas de Reduced Motion. Las pruebas de GPS/heading/interpolación existentes
  permanecen intactas.
- Entrega compatible con OTA del runtime vigente: sin dependencias, configuración
  nativa, APK/Development Build nuevo ni despliegue Railway por esta ronda.
  No se publica OTA ni se despliega backend automáticamente.
- Validaciones: TypeScript, lint, focales **43/43**, suite completa **343/343**,
  worklets, splash, schema MapLibre incluido en focales, export Hermes Android/iOS
  y aislamiento fixture/server/pricing/paths/credenciales/QA PASS.
  Expo Doctor **20/21** únicamente por los cinco patches SDK 57 conocidos;
  no se actualizan dependencias ni se relajan checks.
- QA Android físico del nuevo acabado **PENDIENTE**: en ambos temas comprobar coche
  pequeño y legible a zoom normal, contorno sin efecto insignia y halo muy tenue;
  validar posición/heading en movimiento, reposo y giro de mapa. En Passenger,
  alternar Sol/Luna, cambiar a Driver y reabrir para confirmar persistencia; rotar
  mapa y abrir/cerrar Capas para comprobar la columna sin solapamientos. Repetir
  con Reduced Motion. Sin USB ni Metro, usando la OTA QA de este commit cuando
  se publique sobre el mismo runtime instalado.

### Vehículo compartido Driver/Passenger y telemetría de asignación — 2026-10-10

- Base funcional reportada por el usuario: `3a927c4`. Se inspeccionaron HEAD,
  cambios recientes, docs y actividad disponible; se conservaron los dos logs
  locales ajenos sin modificar/versionar. Glass sigue descartado.
- Causa: Passenger usaba un círculo; Driver tenía una base circular permanente
  bajo el sprite. El Gateway copiaba `offer.sample` al asignar, sin actualizarlo
  con nuevas ubicaciones ni telemetría. La ruta de recogida suplía artificialmente
  el heading ausente, y el journal post-PIN descartaba el heading GPS.
- Ambos roles reutilizan el mismo `VehicleMarker`, Images y PNG cenital Vima
  light/dark existente (52×64, cuerpo 38×50, frente hacia arriba/norte, @3x).
  Se elimina sólo la base circular permanente; adquisición one-shot conservada.
  Symbol usa heading 360° alineado al mapa; desconocido usa orientación neutra
  de viewport. No artwork nuevo ni rotación adicional por bearing de cámara.
  AnimatedSource sigue siendo la única frontera animada MapLibre; Layers normales,
  paint con expresiones validadas, sin React por frame ni animatedProps.paint.
- Rumbo autoritativo: desplazamiento geodésico >=8 m y velocidad plausible
  (<=60 m/s), GPS consistente dentro de 35°, último rumbo bajo el umbral de ruido.
  Reacquisición >60 s no infiere dirección a través del hueco. La ruta planificada
  no demuestra el sentido real de circulación; no se fuerza orientación a ella
  ni se declara map matching. Se conservan coordenadas, interpolación shortest-arc
  y cruces 359°/0° existentes. Reduced Motion Passenger sin interpolación espacial;
  Driver conserva su política essential; ambos sin halo animado bajo reducción.
- Cambio backend aislado: aceptación usa la última ubicación real; actualizaciones
  publican `assignment.sample` sólo para el Driver dueño del viaje activo y avanzan
  la revisión que despierta el long-poll Passenger. Post-PIN propaga lo mismo con
  la revisión existente. `capturedAt`/`headingKnown` son metadata opcional compatible;
  heading ausente se distingue explícitamente de norte. `TripTelemetry.heading`
  opcional se conserva en el journal/replay sin alterar metering, comandos,
  idempotencia, settlement ni borrar credenciales/operaciones offline.
- Telemetría atrasada aceptada para metering no reemplaza una posición con fecha
  más nueva. Passenger sólo muestra el vehículo en ASSIGNED/ARRIVED_PICKUP/
  IN_PROGRESS, nunca flota Home ni otras cuentas; samples sin timestamp o vencidos
  a 60 s quedan ocultos. Deadline y foreground vuelven a evaluar frescura. El marker
  rechaza regresión de sequence/timestamp; identidad se reinicia sólo por cambio
  de cuenta Driver/asignación Passenger, sin remontar mapa/sheet.
- Nuevas revisiones del carro no reemiten targets Camera idénticos. Camera,
  route-fit, geometría de ruta, login, location cadence/watchdog y backend auth
  permanecen sin cambios. El filtrado de rumbo no modifica muestras de metering.
- Despliegue pendiente y **no ejecutado**: primero Gateway compatible en Railway,
  después OTA QA del mismo runtime en ambos teléfonos. La OTA nueva envía heading
  opcional post-PIN y requiere ese Gateway antes de usarla. Sin dependencias,
  cambios nativos, APK/EAS Build ni merge a main.
- Validaciones: TypeScript y lint PASS; suite completa **342/342**, Gateway
  **89/89**, focal final de render Driver/Passenger **10/10**. Worklets, splash,
  schema MapLibre (capas del vehículo incluidas), export Hermes Android/iOS y
  aislamiento fixture/server/pricing/paths/credenciales/QA PASS. Expo Doctor
  **20/21**, únicamente los cinco patches SDK 57 previamente conocidos; no se
  actualizan dependencias. Se mantienen los warnings Node de módulos sin type
  y deprecación react-test-renderer, sin alterar tooling para ocultarlos.
- QA Android físico de esta corrección **PENDIENTE**. Sin USB/Metro: instalar/abrir
  QA compatible y comprobar misma OTA en ambos equipos; uno Passenger y otro Driver.
  Probar light/dark y Reduced Motion, OFFLINE→LOCATING→AVAILABLE, aceptar y observar
  desplazamiento real en ASSIGNED→ARRIVED_PICKUP→IN_PROGRESS. En recorrido seguro,
  comprobar calles horizontales/verticales/diagonales, giros y mapa rotado, detenerse
  para verificar rumbo estable. Sólo el pasajero del viaje ve ese vehículo.
  Activar modo avión >60 s: Passenger deja de presentar la última muestra como
  viva; cerrar/reabrir Driver, reconectar, recuperar viaje/journal y ver posición
  fresca en ambos sin retroceso por replay. Verificar ausencia de crash Fabric/
  MapLibre, mapa sin recentrarse por cada fix y settlement conservado (0 m parado
  continúa siendo válido). Hacer la prueba como acompañante, sin operar al conducir.

### Estabilización QA Android: arranque, cuenta y mapa — 2026-10-10

- Base inspeccionada, origin actualizado y worktree independiente conservado.
  No aparecieron commits posteriores al HEAD citado ni otro checkout con código
  reciente de Astra. Los dos logs locales de QA ajenos siguen sin versionar.
  No se modifican configuración remota, credenciales ni despliegue Railway.
- **Reporte físico del usuario (anterior a este fix):** Railway HTTPS funciona;
  Driver recuperó el viaje tras modo avión + cierre/reapertura de la aplicación.
  Ese resultado sustituye los pendientes históricos de provisionamiento para
  esta instalación QA; no representa una nueva verificación realizada aquí.
- Root ya no devuelve una pantalla vacía mientras espera fonts/preferences:
  muestra progreso con fuente del sistema, oculta splash tras layout y permite
  reintentar fuentes si fallan o superan 10 s. Preferencias tienen límite de 8 s,
  con el fallback conservador existente, sin escrituras ni adopción de lectura tardía.
  Passenger espera mapa y primera medición estable antes de retirar launch;
  si la espera supera 10 s ofrece continuar mientras carga. Una vez retirado,
  launch no vuelve a tapar cambios de escena ni remonta mapa/sheet.
- LiveAccountGate valida una vez por intento con cancelación al perder foco/cambiar
  rol, fence de respuesta y límite de 12 s. Muestra progreso, separa timeout,
  conectividad, credencial inválida y error de servicio; permite reintentar la
  credencial guardada. Una candidata inválida no sustituye la guardada. El mismo
  rol/credencial ya validado reutiliza su sesión al recuperar foco. Se conserva
  el lector SecureStore de los clientes live y del journal después de validar.
- Hit testing: el stack de Capas retenía 192 dp de ancho incluso cerrado y su
  wrapper capturaba toques sobre mapa transparente. Sólo ese wrapper pasa a
  `box-none`; botones, menú abierto, clipping y gestos del sheet no cambian.
- Driver entrega `initialViewState` local al Camera nativo y aplica el target
  más reciente al recibir map-ready. No aparece un marcador sin location ni se
  agregan intents por GPS/revisión. Passenger mantiene el default previo de Camera.
- «Acción sin confirmar»: se distinguen falta de primera muestra GPS, operación
  ya guardada y necesidad de reconciliar. No se atribuye el error físico a una
  causa sin telemetría del incidente. La regresión confirma que 0 m con una muestra
  confirmada permite finalizar; sin primera muestra se conserva el guard vigente.
  Journal, IDs, replay GET-first, lifecycle/settlement, backend y reglas comerciales
  permanecen intactos.
- Validaciones automatizadas: suite completa 335/335; gateway/matching/pricing
  87/87; focal de estabilidad 8/8 y journal 10/10 (incluye reinicio/offline y
  viaje estacionario). TypeScript, lint, worklets, splash, schema MapLibre en
  suite y export Hermes QA Android/iOS pasan. Aislamiento de fixtures, servidor,
  pricing, paths, credenciales y entry QA pasa en ambos bundles con configuración
  ficticia. Expo Doctor 20/21: únicamente los cinco patches SDK57 conocidos;
  no se actualizan dependencias.
- Sin dependencias ni cambios nativos; compatible con OTA del runtime QA instalado.
  No se ejecuta EAS Build, publicación OTA ni redeploy Railway en esta ronda.
  **Android físico PENDIENTE** para estos cambios. Guía: `docs/QA_RELEASE.md`.

### QA EAS Update / Railway y descarte Glass — 2026-10-09

- Integrada la reversión aprobada `6ed4ebf`: Glass descartado; se recuperan
  superficies anteriores y se elimina expo-blur. Sol/Luna, marker Driver,
  Motion y lifecycle preservados. Capas Passenger conserva comportamiento
  anterior: requiere EXPO_PUBLIC_TOMTOM_DISPLAY_KEY pública; provisionamiento
  EAS preview pendiente. Ninguna clave se incorpora al repo.
- Variantes development (.dev), qa (.qa), production (base), nombres/schemes
  independientes. QA internal release APK, channel qa, environment preview;
  expo-updates SDK57, runtime appVersion y versión 0.0.2. Requiere nuevo binario.
- QA habilita pantallas live Passenger/Driver y acceso SecureStore con cambio
  de cuenta/rol; fixtures/DevMenu/bootstrap siguen DEV. Producción bloqueada.
  Media QA usa Bearer en headers y no caché de disco; sin tokens en referencias.
- Railway: configuración repo para una réplica, PORT prioritario, 0.0.0.0,
  volumen /data requerido en modo QA. Todo /v1/** exige AuthConfig/Bearer y
  HTTPS proxy; /health público, /ready sólo tras recuperación durable y
  configuración TomTom/pricing/auth. No se altera la autoridad de matching.
- VERIFICADO: suite completa 325/325; focales presentación/acceso QA 7/7
  (incluye regresión adicional SecureStore/rol/release); gateway 87/87; QA backend
  3/3 con restart v4. TypeScript/lint/worklets/splash y exports Hermes Android/iOS
  QA y production con cachés limpias. Aislamiento fixture/release/credenciales
  y entry QA/prod pasan en ambos bundles. Expo Doctor 20/21 sólo cinco patches
  SDK57 conocidos. Display key local ausente; no se verificó configuración EAS remota.
- PENDIENTE: provisionar Railway/volumen/config privada/dominio HTTPS, variables
  EAS preview/production, vínculo qa→qa; ejecutar EAS Build, instalar APK,
  verificar PC/Metro apagado, OTA compatible y QA físico ambos roles/themes.
  Ningún deploy, build remoto ni OTA se ejecutó. Ver docs/QA_RELEASE.md.


### Interpolación Driver autosuficiente en UI Runtime — 2026-10-09

- `interpolateDriverVehiclePose` conserva `'worklet'` e incorpora literalmente
  las fórmulas vigentes de longitude envuelta, latitude lineal y heading por
  arco corto. Conserva la semántica null. Ya no llama a helpers definidos más
  abajo, que siguen disponibles sin cambios para sus demás consumidores.
- Regresión focal compara ambos cálculos en longitude normal/±180, heading
  359→0/0→359 y heading null↔válido; un guard inspecciona el cuerpo del worklet.
- **VERIFICADO automatizado:** focal Driver/MapLibre **13/13**, suite completa
  **322/322**, TypeScript, lint y transformación worklets. Sin dependencias,
  cambios nativos ni modificación de capas/marker/Passenger.
- Android físico **PENDIENTE**: OFFLINE→LOCATING→AVAILABLE sin crash; primer
  location muestra automóvil, muestras siguientes interpolan y sin location no
  aparece vehículo. No hay cambios nativos ni nuevo Development Build.

### Crash Android de la capa de adquisición Driver — 2026-10-09

- Se quitó `Animated.createAnimatedComponent(Layer)` del halo de adquisición:
  Android rechazaba su `animatedProps.paint` con `0 is not a valid MapLibre layer style`.
  `AnimatedSource` conserva posición/heading y añade `acquisition` a la feature
  real. Un `Layer` normal lee esa propiedad mediante interpolaciones MapLibre:
  radio 28→36, opacidad 0.18→0; Reduced Motion fija acquisition=1.
  Sin ubicación, GeoJSON vacío. Base/automóvil/orden, assets y motion intactos.
- **Validación automatizada:** focal Driver map, style spec, TypeScript, lint,
  suite completa, worklets y checks afectados ejecutados en esta rama.
- **Android físico PENDIENTE:** abrir Driver sin error de render; OFFLINE→AVAILABLE
  sólo muestra automóvil al recibir ubicación real.

### Driver Map v1 y preferencia global Sol/Luna — 2026-10-09

- `DriverVehicleMarker` sustituye el puck Passenger. Artwork propio local SVG +
  PNG 1x/3x light/dark: footprint 52×64, automóvil 38×50, halo base 56 y adquisición
  one-shot hasta 72; misma geometría en ambos themes, sin loops ni recursos remotos.
  La fuente animada mantiene la cadencia existente de 12 Hz y el vehículo queda
  sobre ruta/Traffic/basemap. Sin location real no hay feature; Atlacomulco sólo
  sirve de cámara fallback.
- Matriz autoritativa: OFFLINE/LOCATING/AVAILABLE/PAUSED sólo vehículo con location;
  OFFER vehículo + pickup sin ruta; ASSIGNED añade `routeToOrigin` existente;
  ARRIVED_PICKUP conserva pickup sin ruta; IN_PROGRESS/PAYMENT_PENDING/terminal
  no agregan geometría ni navegación. Primitive pickup compartido conserva el
  artwork/motion Passenger. Offer, CTAs, contratos y lifecycle no cambian.
- Heading Driver opcional: conserva último válido [0,360), arco corto 359→0;
  sin histórico permanece null y usa símbolo alineado al viewport sin rotación
  geográfica inventada. Scope de sesión conserva el boundary por cuenta existente.
  Opción explícita essential en `useVehicleMotion` mantiene smoothing funcional
  con Reduced Motion; Passenger default, validación estricta y fences permanecen.
- Cámara por intención: primera location real, entrada a OFFER, ASSIGNED e
  IN_PROGRESS. GPS/revisions/countdown/ARRIVED/PAYMENT no generan nuevos fits.
  Brújula sólo solicita bearing=0. Chrome derecho Sol/Luna 40×40, brújula y Capas
  usa `RideShell.mapOverlay` absoluto/box-none antes del sheet, sin cambiar sus
  mediciones ni geometría. No se remonta mapa/shell durante cambio de fase/theme.
- Capabilities separadas traffic/incidents derivadas de display key y endpoints
  reales configurados; no se renderiza capa unavailable aunque la preferencia
  esté activa. Row individual disabled; ambas ausentes deshabilitan Capas.
  Se reutilizan layers, preferencias y cierre sincronizado del menú.
- Preferencia global: `stored > env default > light`, únicamente light/dark.
  Root espera fonts + preferencias; storage inválido/fallido usa default sin flash
  productivo. Toggle actualiza inmediatamente context/StatusBar/mapVariant y
  serializa escrituras en el registro existente preservando reducedMotion.
  Sun/light_mode U+E518 y moon/dark_mode U+E51C verificados en cmap bundled.
  Crossfade/rotación discreta usa timing focus; Reduced Motion sólo crossfade.
  URLs custom de mapa siguen autoritativas.
- **VERIFICADO automatizado:** suite completa **321/321** (12 nuevos focales),
  gateway/matching/lifecycle/pricing **87/87**, TypeScript, lint, worklets (22),
  splash, schema MapLibre, exports Hermes release Android/iOS y bundles DEV.
  Fixture isolation DEV/release y checks release pricing/server/paths/credenciales
  pasan. Expo Doctor **20/21** sólo por los cinco patches SDK 57 ya conocidos;
  no se actualizaron dependencias. Warning Node MODULE_TYPELESS_PACKAGE_JSON
  preexistente, no bloqueante. Sin cambios nativos ni nuevo Development Build.
- **Android físico PENDIENTE:** verificar assets/densidad/halo en ambos themes,
  heading ausente→válido y 359→0, smoothing/RM/reconnect, pan sin seguimiento GPS,
  OFFER→ASSIGNED→ARRIVED→IN_PROGRESS→PAYMENT, norte sin mover centro/zoom, capas
  y safe-area/CTAs. Probar toggle rápido, reinicio con tema guardado y continuidad
  global Passenger↔Driver sin flash/remount. Lifecycle/pricing/backend/identidad
  Passenger permanecen fuera del diff.

### Structural sharing Passenger aislado por identidad — 2026-10-09

- `tripQueryOptions` sólo entrega a la reconciliación el `oldData` cuyo `id`
  coincide con el `expectedId` de la query. Al reutilizar un observer de A para B,
  el resultado anterior A deja de contaminar el structural sharing de B; el
  snapshot incoming continúa validándose estrictamente y un incoming cross-ID
  sigue fallando cerrado.
- Regresión con `QueryClient` + `QueryObserver` real reproduce A terminal cacheado,
  cambio del mismo observer a B ya recibido, y avance B rev1 → rev2 → ASSIGNED
  rev3 sin restart. `tripKey(A)` permanece intacto y las trazas B no usan A como
  previous. Sin cambios en reconciliación, identidad/epochs, realtime o backend.
- **VERIFICADO automatizado:** focal **2/2**, suite completa **309/309**,
  gateway/matching/lifecycle/pricing **87/87**, TypeScript y lint.
- Android físico **PENDIENTE**: repetir A terminal → B creado/asignado en la misma
  sesión y confirmar ausencia de `query_structural_sharing previousId=A`.

### Lifecycle autoritativo, meter, settlement y journal Driver — 2026-10-09

- RequestRecord/MatchingCoordinator extiende ASSIGNED → ARRIVED_PICKUP →
  IN_PROGRESS → PAYMENT_PENDING → COMPLETED. Active request y Driver ASSIGNED
  permanecen ocupados hasta terminal. Cancelaciones pre-PIN/no-show persistidos,
  assignmentId obligatorio y commits serializados/idempotentes; PIN sólo Passenger.
- Snapshot v4 deduplica PricingConfig exacta congelada por hash de contenido.
  Migraciones v1/v2/v3 preservadas: bases legacy activas sólo mediante equivalencia
  demostrada de version/profile/override/quote.price; mismatch falla cerrado.
- Meter durable de telemetry consecutiva con timestamp y coordenadas reales,
  segmentos geodésicos y métricas enteras. Paradas ordenadas e incurred codes
  explícitos. Finish exige última sequence confirmada; no routing/repricing remoto.
- Normal conserva quote.price exacto. Early reutiliza priceTrip con basis congelada,
  meter real, minimum normal y sólo extras incurridos. Sin cap ni penalizaciones.
  Cash recibido/problema cierra COMPLETED; disputeId estable cuando corresponde.
- Driver incorpora acciones mínimas en el shell/themes existentes. SQLite KV
  guarda outbox versionado post-PIN con IDs estables, GET antes de replay,
  acknowledgements durables y descarte stale sólo confirmado. Paradas pendientes
  no se presentan como confirmadas. Passenger refleja lifecycle/pago y conserva PIN.
- API, recuperación y procedimiento QA: [TRIP_LIFECYCLE_P0.md](TRIP_LIFECYCLE_P0.md).
  Sin cambios al PricingEngine, launcher, proveedor, navegación externa o Motion.
  Sin dependencias nuevas, cambios nativos ni EAS Build.
- **VERIFICADO automatizado:** focales lifecycle/HTTP/journal **28/28**, suite
  completa **307/307**, gateway/matching/pricing **87/87**, TypeScript y lint.
  Worklets (19 archivos), splash, export Hermes Android/iOS y bundles DEV pasan;
  aislamiento fixture/release, pricing/server, paths y credenciales pasan en
  ambas plataformas. Expo Doctor **20/21** sólo por los cinco patches SDK 57
  conocidos (expo, constants, linking, router y sqlite); no se actualizaron.
  Warning Node MODULE_TYPELESS_PACKAGE_JSON preexistente, no bloqueante.
  **Android físico PENDIENTE**: E2E ambos themes, PIN/llegada/no-show, normal/early,
  paradas/extras, pagos, modo avión/reinicio/replay, teclado/safe-area/CTAs.

### Cloudflared local y ADB opcional para QA — 2026-10-08

- En Windows el launcher resuelve y valida `cloudflared --version` primero en
  `.runtime/tools/cloudflared.exe` y después en `PATH`; el mismo comando
  resuelto inicia el Quick Tunnel. En otros sistemas conserva `cloudflared`
  desde `PATH`. No descarga, instala ni versiona binarios.
- ADB deja de ser requisito del preflight. Sólo exactamente un dispositivo en
  estado `device` inicia `adb -s <serial> logcat`; ausencia, cero dispositivos,
  múltiples, unauthorized, offline, error o salida inválida generan un warning
  específico y la sesión continúa sin seleccionar arbitrariamente un serial.
- Gateway, cloudflared y Metro conservan lifecycle crítico: su fallo limpia la
  sesión y termina non-zero. ADB se registra para cleanup si inicia, pero su
  error o salida posterior no dispara el fatal global. `adb.log` sólo existe
  cuando se intentó iniciar la captura; los demás logs conservan ubicación y
  redacción en `.runtime/qa/<timestamp>-<theme>/`.
- `npm run qa:light` y `npm run qa:dark`, el orden Gateway → health → tunnel →
  Metro, la URL automática, themes, configuración externa y cleanup de árboles
  permanecen iguales. Sin dependencias ni cambios nativos.
- **VERIFICADO automatizado:** focales del launcher **11/11**, suite completa
  **278/278**, gateway/matching/pricing **68/68**, TypeScript, lint, worklets
  (19 archivos), splash y sintaxis Node. Expo Doctor conserva **20/21** porque
  el entorno no puede resolver `exp.host`; no se cambiaron dependencias.
  QA live light/dark sin USB/ADB sigue **PENDIENTE**.

### Frontera HTTP Passenger y launcher de QA Android — 2026-10-08

- La excepción previa a `trip_reconcile` queda localizada en la frontera HTTP
  Passenger: un envelope con revision/phase inválidos o un snapshot matching
  estructuralmente inválido podía lanzar dentro de `decodeMatchingTrip` sin
  diagnóstico de origen. La reproducción separada `fetch(B)` con `id=A`
  confirma además el riesgo de identidad tardía. La nueva frontera
  `trip_http_snapshot` clasifica ambos casos antes del decode completo;
  `validateTrip`, `reconcileTripWithContext` y las invariantes de identidad
  permanecen estrictas.
- La traza DEV sanitizada registra sólo origin/endpoint lógico, `expectedId`
  cuando existe autoridad, `incomingId`, revision/phase válidos, epoch,
  accepted/rejected y una razón tipada: `id_invalid`, `id_mismatch`,
  `revision_invalid`, `phase_invalid` o `snapshot_invalid`. No incluye quote,
  coordenadas, assignment, perfil/PIN, bearer, headers ni payload completo.
  Create no confunde `requestId` con trip ID y `/active` no inventa identidad.
- La regresión A→B→C completa respuestas HTTP/realtime tardías de A y B en
  órdenes distintos: C permanece visible, query keys y revisions siguen
  aisladas, no se reinicia realtime obsoleto y Passenger no queda bloqueado.
  `adoptTripIdentity` y su epoch síncrono siguen siendo la única autoridad.
- Passenger deja de renderizar `flow.error.message`. Los errores internos de
  snapshot/identity/reconciliation se proyectan como `No pudimos actualizar tu
  viaje. Reintenta.`; otros errores no allowlisted usan copy genérico seguro,
  conservando Error, retry y request activa para diagnóstico y recuperación.
- `scripts/qa-session.cjs` implementa un único launcher para `npm run qa:light`
  y `npm run qa:dark`: preflight → Gateway → `/health` → Cloudflare Quick
  Tunnel → URL pública → Metro dev-client `--tunnel` → captura ADB. Hereda la
  configuración externa, no lee rutas personales ni imprime secretos, y
  guarda streams separados en `.runtime/qa/<timestamp>-<theme>/`.
- Ctrl+C, SIGTERM, error de startup o salida de un hijo crítico detienen nuevos
  hijos y limpian Metro, cloudflared, Gateway y ADB. En Windows se cierra el
  árbol con `taskkill /T`; en POSIX se usan grupos de proceso. El cleanup es
  idempotente y no depende de sleeps fijos.
- **VERIFICADO automatizado:** TypeScript, lint, suite completa **274/274**,
  gateway/matching/pricing **68/68**, worklets (19 archivos), splash, exports
  Hermes Android/iOS release y development, y aislamiento fixture/release y
  frontera móvil del release. Expo Doctor conserva **20/21** por no poder
  resolver `exp.host`; no se actualizaron dependencias. El check de frontera
  sobre export DEV sigue encontrando el header público `TomTom-Api-Key` de
  Orbis Display ya presente en la base; el export release pasa limpio.
- Sin dependencias ni cambios nativos. La sesión real con cloudflared, Metro,
  ADB y Android físico sigue **PENDIENTE**; no se ejecutó el launcher live.

### Driver UI final y critical viewport de Offer — 2026-10-08

- `DriverLiveScreen` sigue siendo controller. `DriverOffer` pasó a
  `src/features/driver/` junto con la presentación productiva; location,
  queries, realtime, intents, operationIds, retry y trazas permanecen en sus
  límites existentes.
- OFFLINE, LOCATING, AVAILABLE y PAUSED conservan composición `compact`;
  ASSIGNED conserva `operational`. Cada superficie separa contexto, detalle
  secundario y una action/error zone no desplazable con `flexShrink: 0`.
  `Disponible`, `Desconectarme`, retry y `Cancelar asignación` quedan fuera de
  cualquier ScrollView; sólo el detalle de vehículo de ASSIGNED puede desplazarse.
- Offer es una superficie sin scroll con `Nueva solicitud`, countdown,
  recogida, ETA, `Aceptar` y `Rechazar`. Nombre y dirección limitan líneas
  visuales y conservan el contenido completo en accesibilidad. Error/retry vive
  en la misma zona crítica sin alterar las fences de accept/reject.
- El contrato real de Offer continúa limitado a `id`, `requestId`, `expiresAt`,
  `etaMinutes` y `pickup`. No se muestran destino, distancia, tarifa ni ganancia
  porque no existen de forma autoritativa en `DriverState`.
- La safe area se aplica una sola vez en la raíz Driver; light/dark comparten
  árbol y medidas. Mapa, Camera, fallback Atlacomulco, Passenger, backend,
  matching, lifecycle y Motion permanecen sin cambios funcionales.
- **VERIFICADO automatizado:** TypeScript, lint, focales Driver, suite completa
  **260/260**, gateway **68/68**, worklets (19 archivos), MapLibre/schema,
  splash, aislamiento fixture/release y export Hermes Android/iOS. Expo Doctor
  conserva **20/21** sólo por los cinco patches SDK 57 conocidos; no se
  actualizaron dependencias en esta rama de presentación.
- QA físico Android compacto en light/dark sigue **PENDIENTE**.

### Theme global único light/dark — 2026-10-08

- `RootProviders` resuelve exactamente un `VimaThemeProvider` productivo. Light
  continúa como default y `EXPO_PUBLIC_VIMA_THEME=dark` habilita el preview
  técnico global sólo en DEV; no existe selector, persistencia ni detección de
  horario/sistema.
- Passenger, Driver, `LiveAccountGate`, primitives y componentes compartidos
  consumen el mismo contrato tipado de roles semánticos. Se eliminó el provider
  anidado de Driver, `DriverThemeName`, `resolveDriverTheme` y
  `EXPO_PUBLIC_VIMA_DRIVER_THEME`. `VimaText` obtiene su color base directamente
  del theme activo y los componentes no ramifican por nombre de theme.
- Passenger conserva árbol, medidas, sheet heights, route-fit, Camera, motion,
  contenido e interacciones. Home, Search, reviewing/confirm, requesting,
  matching y assigned cambian únicamente superficies/colores del contrato.
  Driver conserva compact/operational, estados, critical viewport, acciones y
  Offer sin cambios funcionales.
- `VimaMap` deriva light/dark del contexto global para Passenger y Driver. El
  Positron bundled conocido usa `passengerBasemap` o `darkVimaBasemap`. Un style
  custom sigue autoritativo sin recoloring; `EXPO_PUBLIC_MAP_STYLE_DARK_URL`
  permite un style dark explícito y su ausencia conserva el custom light.
- StatusBar cambia contenido claro/oscuro desde el provider raíz. Los assets
  finales Vima no se recolorean; el lockup conserva exactamente el mismo asset
  aprobado.
- **VERIFICADO automatizado:** TypeScript, lint, suite completa **256/256**,
  gateway **68/68**, worklets (19 archivos), aislamiento fixture/release,
  splash y export Hermes Android/iOS. Expo Doctor completó **20/21** únicamente
  por los cinco patches SDK 57 conocidos; no se actualizaron dependencias en
  esta rama visual.
- Sin dependencias ni cambios nativos. QA físico Android global light/dark sigue
  pendiente en Passenger y Driver; no se declara PASS funcional de
  A→cancel→B→assigned+PIN ni retry/provenance.

### Driver UI v1 A claro + B oscuro y viewport crítico — 2026-10-08

- `DriverLiveScreen` conserva auth, query/realtime, ciclo de ubicación y
  `createDriverActions`; la presentación real vive en `src/features/driver/` y
  consume exclusivamente `DriverState`. Se retiraron `Driver P0`, accountId,
  revision, IDs y estado técnico del viewport; las trazas DEV siguen en consola.
- OFFLINE, LOCATING, AVAILABLE y PAUSED usan composición `compact`; ASSIGNED
  usa `operational`. Título, estado GPS/conectividad, error y acción crítica
  permanecen en una región no desplazable. Sólo los datos secundarios reales
  de ASSIGNED pueden usar ScrollView; `Cancelar asignación` queda fuera.
- OFFLINE muestra `Conectarme`; LOCATING muestra estado humano de señal y sólo
  el punto de ubicación puede pulsar; AVAILABLE permite dejar disponibilidad;
  PAUSED reutiliza la acción vigente de reanudación. ASSIGNED muestra pickup y
  ETA reales, sin llamada, mensaje, navegación ni fases inventadas.
- `DriverOffer` no cambió: countdown, pickup, ETA, Aceptar/Rechazar, orden,
  región crítica, target/operationId y `offer_render` se conservan.
- Theme light sigue siendo default. Dark global usa base `#0B0F0E`, surfaces
  `#121816`/`#18201D` y texto `#F6F8F7`, con las mismas keys, árbol y geometría.
  Preview oscuro únicamente en DEV mediante `EXPO_PUBLIC_VIMA_THEME=dark`;
  no hay selector ni persistencia y el mismo theme alcanza toda la app.
- Sin location se centra el mapa en el único fallback Atlacomulco compartido,
  nunca en world view. El basemap oscuro sólo recolorea el Positron bundled de
  schema conocido; un style URL explícito permanece autoritativo e intacto.
- Transiciones de contenido usan Motion v1.2 (240 ms), botones conservan press
  0.98 y Reduced Motion elimina scale/loops. El pulso de ubicación se habilita
  sólo en LOCATING; el shell y mapa permanecen montados entre estados.
- **VERIFICADO automatizado:** TypeScript, lint, suite completa, gateway
  **68/68**, worklets (19 archivos), schema MapLibre incluido dark, splash,
  aislamiento fixture/release y export Hermes Android/iOS. Expo Doctor completó
  **20/21**: la validación remota del esquema no pudo consultar `exp.host` desde
  el sandbox; no se cambiaron dependencias para ocultarlo.
- Sin dependencias ni cambios nativos. La verificación física Android de ambos
  temas y todos los estados sigue pendiente; tampoco se declara PASS el flujo
  A→cancel→B→assigned+PIN ni retry/provenance sin ejecutarlo en dos teléfonos.

### Epoch de identidad Passenger e intenciones Driver inmutables — 2026-10-08

- `adoptTripIdentity` es el único punto que cambia identidad Passenger. El
  helper request devuelve un snapshot validado sin tocar cache; `seedActiveRequest`
  queda absorbido. Request receipt, bootstrap y recuperación 409 pasan por la
  misma operación, con origen tipado. Liberar una identidad exige estado terminal.
- Cada cambio A→B/A→none incrementa un epoch síncrono, detiene explícitamente
  realtime A y cancela exactamente `tripKey(A)` antes de sembrar/exponer B y
  suscribir B. Cache histórico no se borra. Bootstrap/409/request/command/
  fetch/reconnect y callbacks realtime llevan fences; abort no es la única defensa.
  Respuestas de un epoch anterior no cambian UI, identidad ni cache vigente.
- Reconciliación estricta con contexto DEV `trip_reconcile`: origin, IDs,
  queryKey, epoch y revisions, nunca payload. Structural sharing exige el ID
  de su queryKey; command receipts, `command.tripId`. IDs distintos siguen
  fallando; snapshot/invariante v3 no cambia.
- Driver reemplaza `act(kind?, run?)` por `startDriverAction(intent)` y
  `retryPendingDriverAction()`. Pending contiene exclusivamente intent congelada
  y operationId: ref síncrona impide doble press; retry reutiliza target/ID.
  Snapshot autoritativo con otro target o error 4xx descarta pending; una oferta
  expirada no admite retry. Location automática permanece fuera del mecanismo.
- Cadena sanitizada `driver_action_press` → `driver_action_request` →
  `driver_action_http_received` → `driver_action_commit`, correlacionada por
  intent/operationId/requestId. HTTP usa el target de la URL; para offers el
  servidor obtiene requestId de su registro, sin extender el body. Retry
  idempotente puede repetir recepción HTTP, nunca un segundo commit.
- **VERIFICADO automatizado:** suite **245/245**, gateway/matching/pricing
  **68/68**; incluye A cancelada → B creada → oferta/accept reales → B assigned
  con PIN, completando después fetch/poll/bootstrap A mediante deferreds.
  TypeScript, lint, worklets, MapLibre/schema, splash, Hermes Android/iOS
  DEV/release y aislamiento vigentes. Doctor **20/21** sólo por los cinco
  patches SDK57 conocidos, sin cambios de dependencias.
- Visual Passenger/Driver, mapas, pricing, ranking, TTLs, watchdog/location y
  lifecycle post-assignment intactos. Sin cambios nativos, EAS Build ni merge.
- **PENDIENTE físico Android:** secuencia A→cancel→B→assigned con PIN incluso
  con reconexiones/respuestas tardías; cancelación Driver con los cuatro eventos
  y exactamente el mismo operationId/requestId; retry ambiguo del target original
  y ausencia de cancelación de C mediante pending B.

### Identidad Passenger activa y trazabilidad de oferta/availability — 2026-10-08

- Snapshot v3 incorpora `activeRequestByOwner` en el mismo commit que request
  e índice idempotente. Una nueva intención recibe `409 active_request_exists`
  antes de consultar otra quote si el owner ya tiene SEARCHING o ASSIGNED.
  Cancelación/NO_DRIVER_FOUND liberan el índice; asignación y reasignación de
  la misma request lo conservan. El retry original mantiene su precedencia.
- Migración v1→v2→v3 sin borrar historial: una ASSIGNED prevalece; en otro caso
  se conserva SEARCHING más antigua (`createdAt`, desempate `id`). Duplicadas
  SEARCHING pasan a CANCELLED, revocando ofertas e incrementando revisions.
  Dos ASSIGNED del mismo owner o un índice inconsistente fallan cerrados.
- GET autenticado `/v1/passenger/requests/active` devuelve snapshot o null.
  Bootstrap Passenger online bloquea crear hasta resolver; recupera identidad
  en su propio `tripKey`. Reconnect sin ID vuelve a consultar; con ID conserva
  realtime. Un 409 recupera active sin otro POST ni éxito optimista. Una
  identidad distinta de una local no terminal se rechaza; null no la borra.
  `reconcileTrip` conserva estrictamente su rechazo entre IDs diferentes.
- Trazas sanitizadas inyectables server: `request_active`, `request_terminal`,
  `offer_commit`, `driver_state_offer`, `availability_transition`. Poll añade
  stream/entity conservando pollId y coalescing. DEV `offer_render` se emite
  al cambiar identidad/revision/expiración, nunca por cada tick del countdown.
- Driver usa operationIds tipados y conserva el mismo ID ante retry ambiguo.
  Las transiciones de disponibilidad pasan por provenance tipada: únicamente
  `explicit_offline` puede llevar a OFFLINE. TTL conserva LOCATING; expiración
  conserva PAUSED; background/unmount no escribe disponibilidad.
- La región crítica de oferta muestra countdown, pickup, ETA y Aceptar/Rechazar
  fuera de ScrollView, antes de cualquier contenido técnico. No añade datos ni
  UI Driver A/B. Oferta vencida deja ambos botones no accionables.
- **Automatizado:** cobertura de índice/migración/restart/carreras, bootstrap,
  409, cancel→nuevo ID, ownership, trazas/provenance y render sin scroll.
  TypeScript, lint, suite completa **238/238**, gateway/matching/pricing
  **67/67**, worklets,
  MapLibre/schema, splash, Hermes DEV/release Android/iOS y aislamiento.
  Expo Doctor **20/21** únicamente por cinco patches SDK57 conocidos, sin
  actualizar dependencias. Sin cambios nativos ni EAS Build.
- **PENDIENTE físico Android:** recuperar Passenger tras reinicio, impedir
  segunda activa y cancelar→crear limpia; oferta visible durante ~20 s y cadena
  offer_commit→poll_invalidation→driver_state_offer→offer_render; Driver quieto
  AVAILABLE >60 s, y OFFLINE sólo al pulsar Desconectarme con provenance.
  Watchdog/location, TTLs, ranking ETA, pricing y visual Passenger intactos.

### Watchdog Driver limitado al primer fix nativo — 2026-10-08

- La validación física confirmó permiso, sesión lógica, realtime y la transición
  LOCATING→AVAILABLE. El error restante era un false watchdog: cada callback
  válido volvía a armar el timeout aunque `distanceInterval: 10` no obligaba a
  un Driver quieto a emitir otra muestra dentro de 10 s.
- Cada nueva `watchGeneration` arma ahora un único watchdog de bootstrap al
  completar `watch_attached`. Sólo su primer callback nativo válido lo cancela
  definitivamente; callbacks posteriores continúan sus POST sin watchdog,
  retry o reattach. Una muestra inválida y una last-known fresca no satisfacen
  ese primer fix nativo. Un watcher que no entrega ninguna muestra válida sigue
  retirándose a los 10 s y recuperándose mediante el retry único de 3 s.
- El watcher foreground conserva Balanced accuracy y usa ahora
  `timeInterval: 5000` con `distanceInterval: 0`, para renovar `receivedAt`
  también cuando el Driver está estacionario. Error nativo, background y
  foreground conservan la recuperación aprobada: cada generación nueva obtiene
  su propio watchdog bootstrap y una generación obsoleta no puede afectarla.
- **VERIFICADO automatizado:** TypeScript, lint, suite **221/221**, gateway/
  matching/pricing, worklets, schema/style MapLibre, splash, Hermes DEV/release
  Android/iOS y aislamiento de fixtures, servidor, credenciales, trazas y paths.
  Expo Doctor conserva **20/21** sólo por los cinco patches SDK 57 conocidos;
  no se actualizaron dependencias. Sin cambio nativo: no requiere Development
  Build nuevo.
- **PENDIENTE físico:** mantener un Driver quieto más de 60 s y comprobar que
  permanece AVAILABLE, `receivedAt` se renueva, no aparece «Sin señal…», no se
  emiten `watchdog`/`watch_retry`, existe un solo watcher y un watcher realmente
  sin primera muestra sigue recuperándose.

### Lifecycle Driver estable y hit testing detached — 2026-10-08

- La sesión lógica de ubicación Driver depende de `tracksLocation && focused` y
  sobrevive LOCATING→AVAILABLE, el prompt de permiso y background/foreground.
  `foreground` gobierna únicamente provider/watcher/watchdog/retry nativos: al
  salir se retiran y al volver se revalida provider antes de adjuntar exactamente
  un watcher. Stop lógico queda reservado para unmount, pérdida de foco, cambio
  de availability o de cuenta/cliente; POST en curso y generaciones tardías se
  abortan/ignoran como antes.
- Antes de solicitar permiso se consulta `getForegroundPermissionsAsync`. El
  prompt abre una fase explícita antes de la llamada nativa y sólo la cierra
  cuando la solicitud resolvió y volvió foreground real, si el prompt lo perdió.
  Sus transiciones AppState no destruyen sesión ni long-poll; un background
  normal posterior sí pausa watcher y cancela realtime, y foreground crea uno
  nuevo de cada tipo sin duplicados.
- Las trazas DEV añaden `permission_check`, `location_gate` con motivos
  `not_foreground`, `permission_prompt`, `provider_disabled` y
  `tracking_allowed`; `location_session_stop` y `poll_stop` incluyen motivo de
  lifecycle. Siguen sanitizadas y ausentes de release.
- `VimaRideSheet` incorpora política explícita `sheet | content-only`, con
  `sheet` como default. Sólo los paneles Passenger detached usan `content-only`:
  outer, viewport, presence, viewport Passenger, ScrollView y slot estructural
  del header dejan pasar toques en regiones transparentes; header, buscador,
  contenido, filas, botones e inputs conservan interacción. `MapViewportClip`
  mantiene `overflow: hidden`; no cambiaron offsets, snaps ni mediciones.
- **VERIFICADO automatizado:** TypeScript, lint, suite **220/220**, gateway/
  matching/pricing **57/57**, worklets (19 archivos), schema/style MapLibre,
  splash, export DEV y compilación Hermes DEV Android/iOS, export Hermes release
  Android/iOS y aislamiento de fixtures, servidor, credenciales, trazas y paths.
  Expo Doctor queda en **20/21** sólo por los mismos cinco patches SDK 57; no se
  actualizaron dependencias. Sin cambio nativo: no requiere nuevo Development
  Build.
- **PENDIENTE físico Driver:** completar en un Android real la cadena permiso →
  provider → watcher → callback → POST AVAILABLE; comprobar mismo session/poll
  durante prompt, un watcher/poll tras background real y oferta Passenger.
- **PENDIENTE físico mapa Passenger:** en Home y Search iniciar pan desde todas
  las regiones visualmente libres, incluida la zona inferior sin CTA, y confirmar
  que input, quick places, resultados, scroll y botones siguen recibiendo toques.

### Observabilidad Driver location y coalescing realtime — 2026-10-07

- Driver location emite en DEV trazas estructuradas con `locationSessionId` para
  permiso, provider, last-known, attach/callback/error/watchdog/retry, POST y
  cierre. Los campos quedan limitados a IDs, booleanos, frescura, availability,
  revision, status/code sanitizado y duración; no se registran coordenadas,
  heading, credenciales, perfiles, payloads ni URLs. El logger queda inerte con
  `__DEV__ === false` y su marcador se comprueba ausente del bundle release.
- La sesión usa `getProviderStatusAsync` y el error handler real, tercer
  argumento de `watchPositionAsync` en Expo Location SDK 57. Servicios/provider
  deshabilitados mantienen LOCATING, muestran error recuperable y usan el retry
  controlado existente sin POST. Error async y watchdog invalidan la generación
  anterior, retiran la subscription y comparten la misma ruta de retry.
- Una generación identifica al watcher vigente: existe como máximo una
  subscription, un watchdog y un retry. Un error/callback tardío de una
  generación retirada no puede afectar al reemplazo; stop invalida callbacks,
  aborta el POST en curso y limpia subscription/timers. LOCATING→AVAILABLE sigue
  usando la misma sesión foreground.
- Cada long-poll lleva `pollId` y trazas DEV de inicio/resultado/error/retry/
  reconciliación/fin. Tras reconectar, revision nueva produce sólo invalidación;
  sin revision nueva produce sólo callback de reconexión. Nunca se ejecutan
  ambas reconciliaciones para el mismo resultado y cada subscription conserva
  un único poll secuencial. GET continúa siendo la autoridad.
- **VERIFICADO automatizado:** TypeScript y lint; suite **214/214**; gateway/
  matching/pricing **56/56**; worklets (19 archivos), splash, export nativo DEV
  Android/iOS, Hermes release Android/iOS y aislamiento de fixtures, servidor,
  secretos, trazas DEV y paths. Expo Doctor queda en **20/21** sólo por los
  mismos cinco patches SDK 57; no se actualizaron dependencias. Cambio JS/TS y
  documentos, sin dependencia ni módulo nativo nuevo: no requiere Development
  Build.
- **PENDIENTE físico:** reunir la cadena `permission_result granted` →
  `provider_result enabled` → `watch_attached` → `watch_callback` →
  `location_post_start` → `location_post_receipt AVAILABLE`, confirmar después
  GET Driver AVAILABLE con location, mapa centrado y oferta desde Passenger
  SEARCHING. Repetir con GPS off/on, background/foreground, watchdog y pérdida/
  reconexión de red; no se marca PASS hasta completar esa evidencia.

### Bootstrap Driver location → availability → matching — 2026-10-07

- Driver añade el estado autoritativo `LOCATING`. La intención AVAILABLE queda
  LOCATING sin muestra fresca y cambia a AVAILABLE en el mismo commit que
  persiste una ubicación real válida. Sólo AVAILABLE con location de menos de
  60 s entra al ranking; no existen coordenadas por defecto ni éxito optimista.
- La última muestra vive únicamente en `DriverRecord`. Snapshot schema v2
  conserva coordinate, heading opcional, receivedAt y locationRevision; una
  migración v1 determinista convierte AVAILABLE sin location a LOCATING,
  revoca ofertas incompatibles y preserva requests, assignments e idempotencia.
  Estados v1 realmente inválidos siguen fallando cerrados.
- El scheduler agenda exactamente `receivedAt + 60 s`. Al vencer cambia
  AVAILABLE→LOCATING, aumenta revision, revoca oferta ACTIVE y despierta la
  búsqueda sin volver a ofrecer ese Driver a la misma request. OFFLINE, PAUSED
  y ASSIGNED permanecen intactos; cancel assignment decide AVAILABLE/LOCATING
  con la frescura actual y conserva la regla de tres expiraciones→PAUSED.
- Driver DEV sustituyó el polling `getCurrentPositionAsync` por una sesión
  foreground `watchPositionAsync`, activa sólo en LOCATING/AVAILABLE con foco y
  app activa. Last-known se envía únicamente si es válida y <60 s; watchdog de
  10 s limpia y recrea tras 3 s. Blur/background/cambio de estado/unmount
  cancelan subscription, timers y requests. La UI muestra «Localizando…».
- **VERIFICADO automatizado:** TypeScript y lint; suite **204/204**; gateway/
  matching/pricing **54/54**; regresión focal **28/28**; worklets, MapLibre/schema
  (suite), splash, Hermes Android/iOS DEV y release, aislamiento de fixtures,
  servidor, credenciales y paths. Expo Doctor queda en **20/21** exclusivamente
  por los mismos cinco patches SDK 57; no se actualizaron dependencias.
  Cambio sólo JS/TS y documentos: no requiere nuevo Development Build.
- **PENDIENTE físico:** en Driver pulsar Disponible y comprobar LOCATING→
  AVAILABLE con coordinate/receivedAt reales, mapa centrado y oferta al crear
  una request Passenger SEARCHING. También validar permiso lento/denegado,
  watchdog, background/foreground, TTL y restart en dos dispositivos.

### Crash Android `Missing approved text: body` — 2026-10-07

- El gate live Passenger montaba `VimaText variant="body"`; esa variante sólo
  pertenece al API interno `textStyle` y no existe en el theme público. El prop
  aceptaba cualquier `string`, por lo que TypeScript no detectó el error y el
  guard runtime detuvo el arranque.
- Los tres callsites del gate y los siete del Driver DEV usan ahora
  `bodyRegular`, conservando el peso visual regular. No se cambió layout, diseño,
  Motion, mapa, gateway, matching ni lógica funcional.
- `VimaTextVariant` deriva de `keyof typeof lightTheme.text`; `body` falla ahora
  en TypeScript. `VimaSurfaceVariant` se cerró igualmente sobre
  `keyof typeof lightTheme.surfaces`, ya que todos sus callsites son estáticos y
  aprobados y no requirió refactor adicional.
- **VERIFICADO automatizado:** TypeScript, lint, suite **195/195**, gateway/
  matching **48/48**, worklets y Hermes Android/iOS pasan. Las siete variantes
  públicas renderizan, el estado inicial de `LiveAccountGate` Passenger monta
  sin la excepción y el bundle DEV compila para Android/iOS. La
  cobertura type-level usa `@ts-expect-error` para impedir que `body` vuelva al
  API público. Aislamiento release/fixtures/credenciales/paths y splash pasan.
  Expo Doctor conserva **20/21** sólo por los cinco patches SDK 57 conocidos;
  no se actualizaron dependencias. Android físico Home y Search → reviewing
  siguen **PENDIENTES**. Cambio sólo JS/TS; no requiere nuevo Development Build.

### Request/matching autoritativo y Driver DEV mínimo — 2026-10-07

- Request real con quote owned/priced congelada, cancelación pre-assignment,
  ofertas de 20 s a grupos de hasta dos Drivers por ETA real, assignment y
  cancelación Driver que vuelve a búsqueda sobre la misma request/deadline.
  Un coordinador serializa commits; TomTom corre fuera del lock y sus resultados
  se revalidan. No se implementó lifecycle posterior al assignment.
- Auth externa `VIMA_AUTH_CONFIG_PATH`, role/ownership por endpoint, tokens
  comparados sin loguearlos. Gate técnico DEV guarda/cambia/limpia el token en
  SecureStore. Se mantiene el rechazo de bearer sobre HTTP.
- Snapshot versionado `.runtime/matching-v1.json`, temporal + fsync + rename,
  idempotencia/revisions duraderas y recuperación de expiraciones. Corrupción
  falla cerrada. No se persisten bearer ni perfiles reconstruibles.
- Passenger live conserva shell/draft/quote y usa request/fetch/execute reales,
  RealtimeTransport de invalidaciones + Query/reconcile. 60/120 son hitos UI
  locales; NO_DRIVER_FOUND usa expired. Cancelación después de assigned queda
  deshabilitada. Driver `/dev/driver` reutiliza DriverRideShell/primitivas con
  disponibilidad, ubicación foreground, offer Accept/Reject y Cancelar asignación.
- Recuperación de create ambiguo conserva quote e ID originales aunque se
  renueve la query; Back no abandona ese intento sin reconciliar. Un rechazo
  definitivo libera el intento. No hay éxito optimista de request/comandos.
- **VERIFICADO automatizado:** TypeScript, lint, suite **194/194**, gateway/
  pricing/matching **48/48** (20 tests nuevos contando la recuperación renderizada
  de Passenger), carreras/restart y E2E HTTP con rutas y pricing sintéticos.
  Worklets, schema/style MapLibre (suite), Hermes release Android/iOS, splash,
  fixture/release/server/credential/path isolation y `git diff --check` pasan.
  Expo Doctor **20/21**: únicamente los cinco patches SDK 57 conocidos; sin
  actualizar dependencias. Warnings existentes de Node typeless y renderer
  de tests no bloquean las pruebas.
- Export DEV Android/iOS con Driver/gate incluido y fixture isolation correcto.
  Scan adicional de configuración/credenciales server-only ausentes pasa en DEV.
  Aplicar también `check-mobile-boundary` a DEV detecta el header público
  `TomTom-Api-Key` de Orbis Display ya existente en `VimaMap`, no una key secreta
  ni código matching del servidor. Se conserva el check sin relajar y pasa en
  release; no se modificó Map Display/Traffic para ocultar ese resultado.
- **PENDIENTE físico y TomTom E2E live:** no hay HTTPS físico ni dos dispositivos
  disponibles en esta sesión; tampoco configuración auth/pricing/key en el
  entorno servidor. No se afirma PASS físico. Runbook, endpoints y escenarios:
  [MATCHING_P0.md](MATCHING_P0.md). Sin dependencias ni cambios nativos.

### Origen único y offsets fraccionarios del sheet — 2026-10-06

- Home y Search conservan el punto azul de ubicación actual. Al entrar en
  reviewing y estados posteriores, el origen visible prefiere el draft actual
  sobre la quote. Si el pin verde y el punto azul comparten exactamente las
  coordenadas, sólo se monta el pin verde; si las posiciones difieren, ambos
  permanecen visibles. Una quote nueva o renovada del mismo draft no cambia
  la identidad del marker ni reinicia su entrada; editar realmente la posición
  del origen sí puede ejecutar la entrada aprobada.
- `allowedSheetGeometry` acepta exclusivamente diferencias de redondeo
  IEEE-754, con tolerancia proporcional a la magnitud y derivada de
  `Number.EPSILON`. Canonicaliza límites y target a offsets permitidos exactos,
  sin ampliar los bounds devueltos. Valores no finitos, listas vacías, offsets
  fuera de rango y targets sin offset permitido continúan rechazándose.
- Pruebas automatizadas cubren las transiciones de markers, quote y alturas
  fraccionarias del sheet. **Android físico PENDIENTE** de revalidar Search →
  reviewing, llegada/renovación de quote y edición repetida de destino con
  teclado/cambios de altura. Camera, route-fit, Motion 1.2 y geometría funcional
  del sheet no cambiaron. Sin cambio nativo ni EAS Build.
- TypeScript, lint, suite 174/174, gateway 29/29, worklets, schema/style
  MapLibre, splash, Hermes Android/iOS y aislamiento de fixtures/release/
  credenciales pasaron. Expo Doctor queda en 20/21 sólo por los cinco patches
  SDK 57 conocidos; no se actualizaron dependencias.

### Mediciones Passenger sin remount visible — 2026-10-06

- Tras eliminar el doble árbol con `PassengerScenePresence`, Android aún mostró
  un parpadeo residual: `measureKey` seguía siendo la `key` React del header y
  viewport. Ambos nodos visibles se desmontaban al cambiar fase, quote, lugares
  o geometría de ruta.
- Header, viewport y contenido ahora conservan identidad React. `measureKey`
  sólo identifica la generación lógica de header/content/viewport y del alto
  visible del sheet. Las últimas alturas físicas mantienen continuidad mientras
  se reciben nuevas medidas; una lectura nativa tras layout revalida también
  dimensiones idénticas que no vuelven a emitir `onLayout`. Callbacks anteriores
  a la generación vigente se descartan. `settledSheetHeight` y route-fit sólo
  aceptan las tres medidas validadas para la generación actual.
- Permanecen intactos `PassengerScenePresence`, Motion 1.2 interno, geometría
  final del sheet, Camera, route-fit, Search y mapa. **Android físico PENDIENTE**
  de repetir Search → reviewing, confirm → Home y llegada/renovación de quote,
  incluidos cambios rápidos. Sin dependencias, cambio nativo ni EAS Build.
- Validación: TypeScript, lint, suite 171/171, gateway 29/29, worklets,
  schema/style MapLibre, splash, Hermes Android/iOS y aislamiento de
  fixtures/release/credenciales pasaron. Expo Doctor 20/21 conserva sólo los
  cinco patches SDK 57 conocidos; no se actualizaron dependencias.

### Transición estable entre escenas Passenger — 2026-10-06

- En Android físico se observó un flash blanco en Search → reviewing y un ghost
  de dos escenas en confirm → Home. La causa era el `ElementEntrance` exterior
  con `key={scene}` y `exiting`: retenía el árbol anterior mientras el nuevo
  empezaba con opacidad cero.
- `PassengerScenePresence` mantiene un único wrapper y un único árbol de escena.
  Reemplaza el contenido sin salida retenida y aplica una sola entrada
  interrumpible de 12 dp y 240 ms, o 300 ms para matching/assigned, con el
  easing Motion 1.2 existente. Su opacidad mínima es 0.8; otro cambio cancela
  la animación anterior y continúa desde el progreso en curso. Reduced Motion
  mantiene sólo el fade, sin desplazamiento. Las entradas internas siguen
  usando `ElementEntrance`.
- En esa ronda `measureKey` aún remontaba el viewport; la corrección de
  mediciones anterior lo separó de la identidad React visible. No se alteraron
  sheet, mapa, Camera, route-fit, lógica ni tokens Motion.
  **Android físico PENDIENTE** de repetir específicamente Search → reviewing y
  confirm → Home, también con cambios rápidos y Reduced Motion. Sin cambio
  nativo ni EAS Build.
- Validación: TypeScript, lint, suite 169/169, gateway 29/29, worklets,
  splash, schema/style MapLibre, export Hermes Android/iOS y aislamiento de
  fixtures/release/credenciales pasaron. Expo Doctor 20/21 conserva únicamente
  los cinco patches SDK 57 conocidos; no se actualizaron dependencias.

### Cierre estable del menú Capas — 2026-10-06

- `MapControls` conserva Tráfico e Incidentes en una sola superficie de altura
  medida por layout. Un slot animado y anclado al botón Capas colapsa su altura
  y ambos gaps junto con el fade; el menú no entra al reflow del stack.
  La brújula acompaña ese colapso y el botón Capas permanece fijo.
- El glyph X se conserva hasta la finalización del cierre. Un nuevo tap cancela
  el progreso previo y descarta callbacks de cierres obsoletos; al cerrar por
  completo, el menú deja de recibir toques y se oculta a accesibilidad. Reduced
  Motion mantiene el fade y elimina el translate decorativo. No hay timers ni
  cambios en tokens, switches, haptics, Camera, route-fit o geometría del shell.
- Android físico sigue PENDIENTE de comprobar diez ciclos de apertura/cierre,
  interrupción rápida y Reduced Motion. No se realizó EAS Build ni hubo cambios
  nativos.
- Validación: TypeScript, lint, suite 167/167, gateway 28/28, worklets, splash,
  Hermes Android/iOS, aislamiento de fixtures/release y límite de credenciales
  pasaron. Expo Doctor quedó en 20/21 por los mismos cinco patches SDK 57.

### Pricing comercial Atlacomulco y efectivo live — 2026-10-06

- El archivo operativo real `.runtime/pricing/atlacomulco-p0.json` queda
  ignorado por Git y se carga sólo mediante `VIMA_PRICING_CONFIG_PATH` en el
  gateway. Contiene la versión `atlacomulco-p0-20261006-v1`, perfiles URBANO y
  REGIONAL, MXN, TTL 300 s y redondeo final half-up a $1. No se versionaron
  tarifas comerciales, polígonos ni credenciales. La configuración inválida
  sigue fallando cerrada.
- La única región configurada proviene de [INEGI Marco Geoestadístico 2025,
  `Municipios_2025/00mun`](https://lcidsig.inegi.org.mx/server/rest/services/Hosted/Municipios_2025/FeatureServer/0),
  `cvegeo=15014`, `nomgeo=Atlacomulco`, con salida confirmada EPSG:4326. El servicio
  devolvió un Polygon de un solo anillo cerrado y 1304 vértices, sin
  simplificación; `validatePricingConfig` aceptó su geometría. Plaza Atlacomulco
  y CU UAEM Atlacomulco quedan dentro; un destino fuera de esa única región
  conserva `pricing_unavailable`. REGIONAL live espera polígonos municipales
  vecinos aprobados, sin regiones ficticias.
- El Passenger live gateway declara `paymentReady=true` y presenta `Efectivo`
  en la quote. `tripRequestAvailable=false` mantiene `canRequest=false` aun
  con una quote priced. El importe visible continúa derivándose del precio
  autoritativo de `/v1/passenger/quotes`; no se añadió request/matching.
  Startup sólo registra `pricingStatus` y, si está ready, `pricingVersion`, sin
  exponer config, polígono ni credencial. Se observó startup `pricingStatus=ready`
  con la versión aprobada.
- **PRIMER QUOTE LIVE: PASS.** Con la clave de servidor suministrada fuera de
  Git, se ejecutó el cliente Passenger contra el gateway local, TomTom Routing
  real y PricingEngine para Plaza Atlacomulco → CU UAEM Atlacomulco. Resultado:
  `status=priced`, `profile=URBANO`, versión aprobada, ruta real de 196 puntos,
  8562 m, 989 s efectivos con tráfico, MXN, `totalMinor=11300`, extras vacíos y
  sin override. La fórmula independiente sobre esas métricas dio 11322.1 minor
  antes de redondear y 11300 minor después de half-up a 100. `paymentReady=true`,
  `paymentMethod=Efectivo`, `tripRequestAvailable=false`, `canRequest=false`.
  El script de comprobación en `.runtime/pricing/verify-live.mjs` y las claves
  suministradas permanecen fuera del commit.
- **ANDROID LIVE QUOTE: PENDIENTE.** No se recorrió el flujo en un dispositivo
  físico. Para repetirlo: configurar `TOMTOM_API_KEY` sólo en el gateway y
  `VIMA_PRICING_CONFIG_PATH=.runtime/pricing/atlacomulco-p0.json`, arrancar
  `npm run geo:gateway` y apuntar `EXPO_PUBLIC_VIMA_API_BASE_URL` desde el
  Development Build al gateway accesible en la red local. Verificar importe,
  Efectivo, ruta/distancia/duración y CTA deshabilitado por request no disponible.
- Comisión beta 10% y propina fuera de comisión están aprobadas como política,
  pero settlement/payout y su interacción con futuras casetas/extras NO ESTÁN
  IMPLEMENTADOS. No afectan el PricingEngine ni el precio Passenger actual.
- TypeScript, lint, suite completa (168/168), gateway/pricing (29/29), worklets,
  splash, schema MapLibre, export Hermes Android/iOS y checks de aislamiento de
  fixtures/release/paths/credenciales pasaron. Expo Doctor quedó en 20/21 sólo
  por los cinco patches SDK 57 conocidos; no se actualizaron dependencias ni
  se hizo EAS Build.

### Motion 1.2 Passenger — 2026-10-06

- El JSON aprobado de Motion 1.2 conserva easings, política sin springs, SearchCycle
  de 1900 ms, mapa de 420 ms, SearchPulse y haptics. Instant baja a 110 ms;
  feedback dura 180 ms, stagger 28 ms y press llega a 0.97 con salida de 160 ms.
  Las entradas nuevas de Search usan 9 dp/180 ms hasta cinco ítems; la escena
  usa 12 dp con 240 ms o 300 ms en matching/assigned. El settle del pin se
  deriva del total de mapa para conservar sus 420 ms.
- Los controles Passenger usan una sola respuesta de scale por Pressable activo.
  Search interpola el borde verde a verde oscuro y eleva el halo al ganar foco
  durante 160 ms. Un registro de identidades (canonicalId o id) evita reentradas
  por detalles tardíos y rerenders; las colecciones existentes conservan press
  sin entradas repetitivas.
- VimaButton mantiene el mismo frame al cambiar enabled/disabled o
  label/icon/spinner. El wash y la opacidad de estado transicionan en 180 ms;
  loading conserva un indicador visible también con Reduced Motion. El bottom
  nav conserva altura y disponibilidad, con press 0.97, wash y color de estado
  preparado para una transición de 180 ms. Reduced Motion elimina scale,
  desplazamiento y stagger, pero conserva fades funcionales.
- La geometría del mapa, Camera, route-fit, medidas del sheet, snaps, composición, lógica de viaje,
  pricing, routing, matching y persistencia no cambiaron. Android físico sigue
  PENDIENTE de comprobar; no se realizó EAS Build ni hubo cambios nativos.
- Validación: TypeScript, lint, suite 167/167, gateway 28/28, worklets, splash,
  Hermes Android/iOS, aislamiento de fixtures y release, límites de credenciales
  en ambos bundles y schema MapLibre pasaron. Expo Doctor quedó en 20/21 sólo
  por los cinco patches SDK 57 ya conocidos; no se actualizaron dependencias.

### Direcciones integradas al panel Passenger — 2026-10-06

- En reviewing, confirm y requesting, el bloque único de Origen/paradas/Destino
  ocupa el primer lugar del contenido del panel blanco. Conserva borde y halo
  únicos, filas embedded, colores de pines, edición, taps y disabled. Las paradas
  de la cotización también se muestran deshabilitadas en reviewing, entre Origen
  y Destino.
- Se retiraron el accesorio flotante de direcciones y su gap. Home y Search
  conservan sus superficies detached; los tres estados de direcciones usan el
  sheet normal con radio superior 40 dp, inferior 0 y fondo continuo. La altura
  se deriva de las mismas mediciones de header y content, ahora con el bloque
  dentro de content. No cambiaron snaps, route-fit, Camera ni geometría del mapa.
- TypeScript, lint, 163 pruebas, 28 pruebas de gateway, worklets, schema de
  MapLibre, splash, export Hermes Android/iOS y checks de aislamiento de
  fixtures, servidor, credenciales y paths/release pasaron. Expo Doctor queda
  en 20/21 por los mismos cinco patches pendientes de SDK 57; no se actualizaron
  dependencias.
- La comprobación visual en Android físico sigue PENDIENTE; esta ronda no incluye
  cambios nativos ni EAS Build.

### Home/Search integrados, accesos con color y basemap más vivo — 2026-10-06

- En Home, `¿A dónde vamos?` vuelve al interior del mismo panel blanco, después del
  handle: ancho de panel, alineación izquierda y alto 58 dp. Conserva su borde,
  halo y press Motion 1.1. En Search normal de destino hay un solo input, dentro
  del panel después del handle; se eliminó el título flotante de Search. El
  background absoluto/full-height mantiene radio superior 40 dp e inferior 0,
  sin seam. Home conserva panel del 50% de `sheetFrameHeight`; su footprint real
  incluye ahora el buscador interior, y controles/recenter usan la medida del
  sheet sin compensación del antiguo accessory de 68 dp.
- Casa, Trabajo y Favoritos conservan fila y targets de 44 dp; tienen washes
  semánticos verde, azul y rojo suave con iconos del mismo color. En la
  configuración de Casa/Trabajo, `Usar mi ubicación actual` utiliza el lugar
  localizado con dirección o el Reverse existente si falta dirección, y guarda
  por la misma operación `saveSavedSlot`. Si la ubicación carga o no está
  disponible, la acción se desactiva y Search/map selection continúan accesibles.
  No cambió la persistencia ni el comportamiento de Favoritos/Recientes.
- La brújula conserva botón 44×44, columna, bearing, reset al norte, fade 160 ms,
  press y Reduced Motion. Su símbolo usa una aguja de punta norte blanca con
  contorno graphite y punta opuesta graphite. El lockup master Vima pasa de
  32 a 35 dp, mantiene proporción y anclaje `safeAreaTop + 14`/left 16, sin
  fondo; el botón de notificaciones no se movió.
- Sólo el `passengerBasemap` local aumenta visibilidad de `park`, `landcover`
  wood/grass/farmland/wetland y `landuse` recreativo con los filtros reales ya
  verificados de OpenMapTiles. Agua y cauces usan azul más visible; vías path,
  minor y major separan mejor su jerarquía. Source, geometría, labels, RouteLayer,
  Traffic, pins, Camera y estilos custom/productivos no cambiaron. La fidelidad
  de tiles en Atlacomulco todavía necesita Android físico.
- La capa de miniaturas y su catálogo versionable permanecen listos para fotos
  con derechos verificables. No se añadió ninguna foto: la revisión de Plaza
  Atlacomulco y CU UAEM Atlacomulco halló páginas del titular con imágenes,
  pero no una licencia reutilizable explícita. El fallback por categoría sigue
  siendo el resultado real; ver `PLACE_MEDIA_P0.md`.
- Validación: TypeScript, lint, 163 tests, gateway 28 tests, worklets, schema
  MapLibre, splash, Hermes Android/iOS y checks de fixtures, servidor,
  credenciales y paths/release pasaron. Expo Doctor 20/21 señala sólo los cinco
  patches SDK 57 ya conocidos; dependencias intactas. Sin cambios nativos ni
  EAS Build. Android físico sigue PENDIENTE.

### Cierre visual aprobado Home/Search/Confirmación: brújula — 2026-10-06

- El control `MapCompass` usa el glyph `explore` de Material Symbols
  (`U+E87A`), una rosa de los vientos presente en la fuente incluida, en
  lugar de la flecha `navigation` (`U+E55D`). Sigue encima de Capas en la
  columna derecha. Tamaño, superficie, color, bearing, acción al norte,
  visibilidad, fade, press y Reduced Motion no cambiaron.
- El cierre visual de código de Home, Search y Confirmación conserva los
  layouts aprobados. Android físico sigue PENDIENTE de comprobación; no se
  generó EAS Build ni hubo cambios nativos.
- Validación local: TypeScript, lint, 161 tests, worklets, schema MapLibre,
  Hermes Android/iOS, splash y aislamiento de fixtures, servidor, rutas,
  credenciales y release correctos. Expo Doctor pasó 20/21 únicamente por
  los mismos cinco patches pendientes del SDK 57; no se actualizaron
  dependencias.

### Radio superior Passenger de 40 dp — 2026-10-06

- Home, Search, reviewing, confirm y requesting usan radio superior de 40 dp;
  las esquinas inferiores detached siguen en 0 dp. Se conserva la superficie
  absoluta de altura `sheetFrameHeight` detrás de header y content, sin seam.
- No cambiaron Home search, alturas, snaps, mediciones, route-fit, Camera,
  Motion 1.1 ni lógica. Sin dependencias o cambios nativos; Android físico
  PENDIENTE. No se generó EAS Build.
- Validación local: TypeScript, lint, 161 tests, worklets, schema MapLibre,
  Hermes Android/iOS, splash y aislamiento de fixtures, servidor, rutas,
  credenciales y release correctos. Expo Doctor pasó 20/21 únicamente por
  los cinco patches pendientes del SDK 57; no se actualizaron dependencias.

### Radio 64 y buscador Home compacto — 2026-10-06

- El radio superior Passenger es 64 dp en Home, Search, reviewing, confirm y
  requesting; las esquinas inferiores detached siguen en 0 dp. La superficie
  blanca absoluta de altura `sheetFrameHeight` continúa detrás del header y
  contenido, fuera de los accessories y sin participar en layout o touches.
- Sólo en Home, el buscador de 58 dp toma el ancho de su contenido: frame
  centrado sin stretch, pill sin ancho `100%`, padding horizontal 24 dp por
  lado, glyph 21 dp en frame 24 × 24, gap 10 dp y texto `bodyMedium`. El halo
  absolute-fill y el press escalan junto al frame compacto, centrados.
- Home 50%, gap, medidas, snaps, route-fit, Camera, Motion 1.1 y lógica
  permanecen intactos. Sin dependencias ni cambios nativos; Android físico
  PENDIENTE. No se generó EAS Build.
- Validación local: TypeScript, lint, 161 tests, worklets, schema MapLibre,
  Hermes Android/iOS, splash y aislamiento de fixtures, servidor, rutas,
  credenciales y release correctos. Expo Doctor pasó 20/21: sólo señala las
  mismas cinco versiones patch pendientes del SDK 57; no se actualizaron
  dependencias en esta rama.

### Superficie continua detached y buscador Home centrado — 2026-10-06

- En Home, Search de destino con resultados, reviewing, confirm y requesting,
  el radio superior visible de 120 dp lo dibuja una superficie blanca absoluta
  que nace dentro del panel, después del accessory y su gap. Usa el
  `sheetFrameHeight` existente para continuar detrás de header y contenido;
  no participa en layout ni intercepta touches. Las esquinas inferiores son
  rectas (0 dp). Header y viewport ya no pintan blanco opaco propio; el
  viewport conserva `overflow: hidden` para su contenido.
- Los estados no detached conservan el radio de 120 dp en el sheet real. El
  grupo lupa + texto del buscador Home queda centrado horizontalmente dentro
  del pill de 58 dp, sin offsets; se mantienen glyph 21/24 dp, gap 10 dp,
  `bodyMedium`, halo y press.
- La tubería de medidas, Home 50%, snaps, route-fit, Camera, Motion 1.1 y
  lógica permanecen intactos. Sin dependencias ni cambios nativos. Android
  físico PENDIENTE; no se generó EAS Build.
- Validación local: TypeScript, lint, 161 tests, worklets, schema MapLibre,
  export Hermes Android/iOS, splash y aislamiento de fixtures, servidor,
  credenciales, rutas y release correctos. Expo Doctor pasó 20/21: su check
  remoto de versiones patch del SDK 57 pide actualizar `expo`,
  `expo-constants`, `expo-linking`, `expo-router` y `expo-sqlite`. Se deja
  pendiente por estar fuera del alcance sin cambios de dependencias.

### Esquinas de los paneles Passenger — 2026-10-06

- Home, Search, reviewing, confirm y requesting usan radio de 120 dp sólo en
  las dos esquinas superiores de la superficie blanca principal. El contenido
  del panel detached conserva `overflow: hidden` y tiene ambos radios
  inferiores en 0 dp; header y contenido siguen continuos y blancos.
- No cambiaron alturas, snaps, mediciones, layout, route-fit, Camera, motion,
  accessories, bottom nav ni lógica. Sin dependencias o cambios nativos.
  Android físico PENDIENTE; no se generó EAS Build.
- Validación local: TypeScript, lint, 161 tests, worklets, Expo Doctor 21/21,
  schema MapLibre, export Hermes Android/iOS, splash y aislamiento de fixtures,
  pricing/servidor, rutas y credenciales de release, todos correctos.

### Alineación Home, halo de direcciones y nav compacto — 2026-10-06

- Home conserva el buscador de 58 dp, su posición, borde, halo, copy y Motion.
  La lupa de 21 dp queda centrada en un frame de 24 × 24 dp; el texto sigue en
  `bodyMedium`, sin desplazamientos verticales manuales. El gap interno es 10 dp.
- Reviewing, confirm y requesting conservan una sola card exterior para Origen,
  paradas y Destino. Un halo absoluto estático queda detrás de esa card, con
  radio compartido, sombra verde blur 16/spread 4 y opacity 0.18. No ocupa
  layout, no añade halo por fila ni ciclo de animación.
- Bottom nav usa altura real `6 + 48 + max(10, bottomInset)` dp (64 dp de base),
  tabs de 48 dp, gap icono/label de 2 dp y safe-area inferior. Inicio activo usa
  `greenDark` (#00826F); tabs inactivas siguen graphite. Handlers, disponibilidad,
  press, transición Motion 1.1 y Reduced Motion no cambiaron.
- Route-fit, Camera, mapa, sheet, navegación funcional, pricing y persistencia
  permanecen intactos. Sin dependencias ni cambios nativos. Android físico
  PENDIENTE; no se generó EAS Build.
- Validación local: TypeScript, lint, 161 tests, worklets, Expo Doctor 21/21,
  schema MapLibre, export Hermes Android/iOS, splash y aislamiento de fixtures,
  pricing/servidor, rutas y credenciales de release, todos correctos.

### Bloque único de direcciones y radio superior Passenger — 2026-10-06

- Reviewing, confirm y requesting presentan Origen, paradas existentes y
  Destino dentro de una sola superficie blanca con borde y halo verde
  estáticos. Los divisores son internos; las filas embedded no llevan borde,
  sombra, fondo ni radio propios. Conservan pins, texto, targets, press, taps y
  estados disabled. Matching y assigned no usan este accesorio.
- El radio superior local del panel Passenger es 60 dp en Home, Search,
  reviewing, confirm y requesting, aplicado al header blanco real o al sheet
  redondeado según la fase. Las esquinas inferiores permanecen en 32 dp.
- El bloque permanece en el mismo header flotante y la tubería de mediciones
  no cambió: accesorio y panel se cuentan una vez. Home sigue al 50%, buscador
  a 58 dp y gap a 10 dp. Route-fit, Camera, mapa, lógica y Motion 1.1 siguen
  intactos. No hay dependencias ni cambios nativos; Android físico PENDIENTE.
- Validación local: TypeScript, lint, 161 tests, worklets, Expo Doctor 21/21,
  schema MapLibre, export Hermes Android/iOS, splash y aislamiento de fixtures,
  pricing/servidor, rutas y credenciales de release, todos correctos.

### Accesorios flotantes de Home, Search y confirmación — 2026-10-06

- El panel blanco Home conserva su altura de 50%, buscador de 58 dp y gap de
  10 dp. Sus esquinas superiores reales son de 44 dp; las inferiores siguen
  redondeadas a 32 dp cuando quedan visibles.
- Search de destino conserva el título flotante y aloja el único input, con
  borde y halo existentes, en el header del mismo `VimaRideSheet`. El panel
  comienza después del gap con handle y resultados; no hay reserva de título
  ni input duplicado en el contenido. Los demás modos Search mantienen su input
  interno y su comportamiento previo.
- Reviewing, confirm y requesting alojan origen y destino en el mismo slot
  flotante del header; el panel contiene Favoritos/CTA o métricas/pago/CTA.
  Se mantienen los campos, pins, halos, paradas, taps y estados disabled.
  Matching y assigned no usan este accesorio.
- Header y contenido siguen alimentando `headerMeasure`, `contentMeasure`,
  `visibleSheetHeight` y `settledSheetHeight` una vez cada uno. El footprint
  responde a la altura real nueva; no se tocaron route-fit, Camera, bounds,
  padding ni solicitudes de fit. El mapa y sheet siguen persistentes.
- La transición de escenas Motion 1.1, Reduced Motion y el único ciclo
  `useSearchCycle` continúan sin cambios. No hay dependencias ni cambios
  nativos. Android físico sigue PENDIENTE; no se generó EAS Build.
- Validación local: TypeScript, lint, 161 tests, worklets, Expo Doctor 21/21,
  export Hermes Android/iOS y schema MapLibre, splash, aislamiento de fixtures,
  pricing/servidor, rutas y credenciales de release, todos correctos.

### Visibilidad Motion 1.1 y cierre del panel Home/Search — 2026-10-06

- En Search normal de destino, «¿A dónde vamos?» usa el mismo pill flotante de
  40 dp, centrado y con elevación level1 que «Confirma tu viaje». El header
  interno conserva handle y espacio tipográfico reservado para no desplazar el
  input ni cambiar medición/snap; no duplica el texto.
- Home conserva su panel de 50% y buscador separado de 58 dp. Header y contenido
  comparten blanco continuo, radio superior de 32 dp e inferior de 32 dp cuando
  se ve el fondo. Search y reviewing/confirmación mantienen sus radios de 32 dp.
- El contenido de cada escena Passenger usa presencia con salida y entrada
  opuestas dentro del sheet persistente: 12 dp derivados de `shortEnterY * 2`,
  fade y duraciones aprobadas de 300 ms para Home/Search, 240 ms para
  reviewing/confirmación y 480 ms para matching/assigned. La clave de escena
  evita reanimar cambios de consulta o datos dentro de la misma fase. Reduced
  Motion conserva sólo fades. Mapa y `VimaRideSheet` no se remontan.
- El pill flotante de confirmación conserva su posición/estilo y entra con
  fade y 6 dp. SearchPulse termina al salir de matching; assigned usa una sola
  entrada de escena de 480 ms y conserva el haptic existente.
- Press sigue en .98/120 ms; el buscador Home y filas elevadas comprimen la
  sombra durante press y conservan el wash aprobado. Foco Search distingue
  borde verde oscuro y halo más visible con el fade existente de 160 ms;
  sigue habiendo un único ciclo continuo de 1900 ms. Las filas nuevas mantienen
  6 dp/160 ms y stagger de 24 ms. Bottom nav mantiene 240 ms y recorre 12 dp;
  Reduced Motion usa sólo fade.
- Route-fit, Camera, Search/Suggest/Discover funcional, teclado, persistencia,
  mapa, pricing, matching funcional, tabs y contratos siguen sin cambios.
  No se modificaron tokens JSON, dependencias ni código nativo. Android físico
  sigue PENDIENTE; no se generó EAS Build.
- Validación local: TypeScript, lint, 160 tests, worklets, Expo Doctor (21/21),
  export Hermes Android/iOS con schema MapLibre, splash y aislamiento de fixtures,
  pricing/servidor, rutas y credenciales en release, todos correctos.

### Cierre visual Home, Search y confirmación — 2026-10-05

- Sólo Home, Search/selección y reviewing/confirmación/requesting usan radio
  superior local de 32 dp en el panel. Matching/assigned conservan el radio
  del tema; no cambian snaps, gestos, safe area ni viewport.
- El pill Home conserva 58 dp, radio 24 y su frame/márgenes de `f4381e1`.
  Home y Search muestran borde verde permanente sobre la superficie además del
  halo exterior ya existente. Foco, fade de 160 ms, ciclo único de 1900 ms y
  Reduced Motion mantienen su política previa.
- Recientes de Home y «Ver todos» usan `PlaceRow` como lista rica, con thumbnail
  de 64 dp, media aprobada/fallback, dirección de hasta dos líneas, chevron y
  feedback Motion 1.1, sin elevación individual. Las colecciones iniciales de
  Search (Favoritos, Recientes, Populares, Vima Local) usan la misma presentación
  lista de Suggest/Discover; no se alteraron keys ni selección.
- Origen y destino en reviewing, confirmación y requesting son dos superficies
  compactas independientes con separación de 8 dp, borde y halo verde estático.
  El pin de destino sigue rojo y la semántica de taps/disabled permanece.
  No se añadió ciclo de animación a estos campos.
- Permanecen sin cambios el hook y los parámetros de route-fit, Camera,
  Search/Suggest/Discover funcional, mapa, routing, pricing, matching, persistencia
  y navegación. Validación física Android del acabado y la altura óptica del
  panel sigue PENDIENTE; no se generó APK ni se añadió código nativo.
- Verificación local: TypeScript, lint, suite 158/158, worklets, Expo Doctor
  21/21, export Hermes Android/iOS, schema/style MapLibre, splash y aislamiento
  de fixtures/release/credenciales/paths correctos.

### Geometría e intensidad del glow Home/Search — 2026-10-05

- El frame Home comparte exactamente el ancho útil, alto de 58 dp y radio de
  24 dp con el pill. El margen horizontal de 20 dp reside en el frame; el halo
  absoluto ocupa sólo sus cuatro lados y no participa en el layout. La
  posición, gap de 10 dp y medidas del mismo `VimaRideSheet` no cambian.
- Opacidad base del halo Home 0.18, Search 0.20 y Search enfocado 0.30; la
  respiración suave añade hasta 0.05 mediante el ciclo compartido existente
  de 1900 ms. El foco conserva fade de 160 ms. Reduced Motion deja el halo
  estático y visible, sin respiración. No cambia `useSearchCycle` ni el
  `SearchPulse` de matching. Android físico permanece pendiente.
- No cambian lista Search, resultados/teclado, Recientes, geometría del sheet,
  ruta/Camera/mapa, pricing, persistencia ni otros componentes Motion.
- Verificación local: TypeScript, lint, suite 155/155, worklets, Expo Doctor
  21/21, export Hermes Android/iOS, style MapLibre, splash y aislamiento de
  fixtures/release/credenciales/paths correctos. Sin EAS Build.

### Search lista ligera y glow compartido — 2026-10-05

- Search usa la variante `list` de `PlaceRow`: filas continuas sin elevación
  individual, radio y padding discretos, thumbnail de 48 dp, título, dirección,
  chevron y target de 56 dp. Conserva keys, selección, media/fallback,
  feedback de press y entrada escalonada Motion 1.1. Recientes de Home se
  refinaron después a lista rica; se conserva la geometría de panel y buscador.
- El buscador Home tiene halo verde suave; el campo Search usa la misma
  familia visual con más intensidad y transición de foco de 160 ms. El halo
  es una capa absoluta: no modifica tamaño ni layout. Su respiración sutil
  comparte el único ciclo de 1900 ms con `SearchPulse` de matching mediante
  `useSearchCycle`, llamado una sola vez por `PassengerScreen`. Home, Search y
  matching son estados excluyentes; al ocultarse, ir a background o activar
  Reduced Motion, el ciclo se cancela. Con reducción el halo queda estático
  y el foco conserva sólo fade. Matching conserva sus dos anillos y vehículo.
- No cambian Search/Suggest funcional, keyboard, route-fit/Camera, mapa,
  TomTom/Routing, Pricing, Traffic, matching/assigned funcional, controles,
  persistencia ni Motion tokens. No hay dependencia ni código nativo nuevo.
  Android físico permanece pendiente; no se generó APK.
- Verificación local: TypeScript, lint, suite 155/155, worklets, Expo Doctor
  21/21, export Hermes Android/iOS, schema/style MapLibre, splash y aislamiento
  de fixtures/release/credenciales/paths correctos.

### Motion 1.1 y cierre físico de Home Passenger — 2026-10-05

- Se amplía la cobertura del JSON aprobado de Motion v1 sin cambiar sus valores:
  `usePressFeedback` reutiliza escala .98 y 120 ms en botones, buscador,
  shortcuts, filas y controles; Reduced Motion suprime la escala. La entrada
  de contenido nuevo usa 160 ms y 6 dp (sólo fade con reducción), con stagger
  de 24 ms limitado a los primeros cinco resultados nuevos de Search. Keys de
  lugar estables evitan repetir la entrada por renders o reordenamiento.
- El contenido del sheet mantiene transición interrumpible de 300 ms y escena
  asignada de 480 ms; métricas y copy de matching cambian con el timing de
  estado de 240 ms. El pill de confirmación, avisos y acciones nuevas usan
  entradas breves. Search conserva resultados útiles durante Suggest y su
  loading permanece dentro del campo. `SearchPulse` conserva su único ciclo
  de 1900 ms, sin loop adicional.
- Bottom nav entra/sale en 240 ms con fade y 6 dp; Reduced Motion sólo fade.
  Sólo Inicio es funcional y las demás tabs siguen deshabilitadas. Brújula
  mantiene bearing real y fade de 160 ms. El menú de Capas abre en 300 ms y
  cierra en 240 ms con fade y desplazamiento corto (sólo fade en Reduced
  Motion), anclado entre Brújula y botón Capas con gap de
  8 dp; switches y Traffic/Incidents no cambian.
- Home conserva panel 50%, buscador 58 dp y fila guardados 44 dp. Header y
  contenido del panel comparten fondo blanco sin sombras separadas en la
  unión; se reduce sólo su espaciado vertical. Recientes mantiene hasta tres
  filas, thumbnails y ScrollView. No se cambia la frontera visible compartida
  de mapa/controles/CTA ni Home/Recenter de `3ebb1bd`.
- El basemap local ajusta sólo la intensidad de `landcover` ya admitido y
  `landuse` recreativo; conserva los verdes `#D8EEDB`/`#ECF6EF`, fuente,
  filtros, orden y neutralidad donde no hay feature. Una muestra pública de
  tiles OpenFreeMap de Atlacomulco encontró `wood/wood`, `grass/park`,
  `grass/meadow`, `grass/recreation_ground`, `farmland` y usos `pitch`,
  `playground`, `stadium`, `cemetery` entre z13–z14. El TileJSON sirve hasta
  z14 y el renderer sobreescala esos datos en z15–z16; no se infiere vegetación.
- Sin cambios en rutas, Camera/route-fits, matching funcional, pricing,
  persistencia, TomTom, contratos, Traffic, geometría de RouteLayer, safe area,
  top chrome, identidad ni disponibilidad de tabs. Sin dependencias ni código
  nativo nuevo; Android físico y juicio de fluidez permanecen pendientes.
- Verificación local: TypeScript, lint, suite 153/153, schema/style MapLibre,
  worklets, Expo Doctor 21/21, export Hermes Android/iOS, splash y aislamiento
  de fixtures/release/credenciales/paths correctos. No se generó APK.

### Correcciones físicas de Home Passenger — 2026-10-05

- Home normal usa un panel principal del 50% del frame útil, con ScrollView
  para Lugares guardados y hasta tres Recientes. El buscador sigue en el mismo
  `VimaRideSheet`: superficie separada de 58 dp, gap de 10 dp y tipografía
  `bodyMedium`. Los títulos de ambas secciones usan la misma escala contenida.
- La fila Casa/Trabajo/Favoritos mide 44 dp, con iconos de 20 dp y etiquetas
  siempre «Casa»/«Trabajo». Un slot vacío sigue abriendo su configuración;
  uno configurado sigue seleccionando el destino directamente. Persistencia,
  gestión, media y fallback de Recientes no cambian.
- Notificaciones mide 52×52 dp, conserva `level2`, su posición con safe area y
  su estado deshabilitado. El lockup y el resto del top chrome no cambian.
- El borde superior medido del buscador define la misma frontera inferior del
  viewport Home para Brújula/Capas, `LocationCTA` y cámara. Antes de la medida
  nativa se usa la geometría de la interacción del mismo sheet. Los controles
  y `Tu ubicación` quedan encima del buscador; el CTA reaparece tras pan.
  Home inicial y Recenter usan el mismo centro óptico, sin el viejo incremento
  fijo de 28 dp calibrado para otra altura. Reduced Motion conserva su política.
- Las geometrías de Search, reviewing, confirm, request, matching y assigned,
  así como los dos route-fits (incluido `confirmationBottomPadding=28`), siguen
  como en `0030739`. No cambian navegación, bottom nav, edge-to-edge, mapa/sheet
  persistentes, TomTom, routing, pricing, matching ni contratos. Sin cambios
  nativos ni EAS Build.
- TypeScript, lint, suite completa (150/150, incluido schema/style MapLibre),
  worklets 19/19, Expo Doctor 21/21, export Hermes Android/iOS y checks de
  splash, credenciales, fixtures, release y paths correctos.
- PENDIENTE ANDROID FÍSICO: verificar panel y scroll de tres Recientes,
  buscador separado, jerarquía de Notificaciones, Brújula/Capas y `Tu ubicación`
  siempre visibles sobre el buscador, pan + Recenter, y ambos fits con pins
  completos. La implementación no se marca como probada en dispositivo.

### Cierre de composición Home y controles Passenger — 2026-10-05

- Los valores de Home 69%/76 dp/48 dp de esta entrega son históricos y fueron
  sustituidos por la corrección física indicada arriba; los demás estados y
  el fit de confirmación se conservan.
- Sólo Home normal usa un panel principal de 69% del frame útil. El buscador
  «¿A dónde vamos?» permanece dentro del mismo `VimaRideSheet`, como superficie
  blanca de 76 dp y radio 24, separada 10 dp del panel. El panel comienza en
  Lugares guardados; el área táctil del sheet incluye el buscador. Search,
  reviewing, confirmación, request, matching y assigned conservan sus snaps.
- La fila Casa/Trabajo/Favoritos mide 48 dp. Recientes conserva hasta tres
  filas compactas con `resolvePlaceMedia` o fallback semántico. Persistencia y
  acciones de slots, Favoritos y Recientes no cambiaron.
- Brújula de 44 dp está en la columna de controles inmediatamente encima de
  Capas, fuera del top chrome. Mantiene acción al norte y fade de 160 ms bajo
  ambas políticas de movimiento. Notificaciones permanece sola arriba a la derecha.
  Menú de capas tiene ancho mínimo 192 dp e «Incidentes» una sola línea.
- El fit temprano de reviewing conserva padding y bounds. Sólo el fit posterior
  a «Confirmar ubicaciones» suma 28 dp de padding inferior para desplazar
  ópticamente la ruta unos 14 dp hacia arriba; conserva geometría, clearance
  de pins, Camera y lifecycle.
- Sin cambios en persistencia, TomTom, routing, pricing, matching, RouteLayer,
  Traffic, basemap, edge-to-edge, safe area ni bottom nav. Sin dependencias ni
  cambios nativos; no se ejecutó EAS Build.
- TypeScript, lint, suite 149/149 (incluido schema/style MapLibre), worklets
  19/19, Expo Doctor 21/21, export Hermes Android/iOS y checks de splash,
  credenciales, fixtures, release y paths correctos.
- PENDIENTE ANDROID FÍSICO: comprobar altura/densidad/scroll en Home, toque del
  buscador separado, columna brújula/Capas y menú expandido, tres Recientes,
  media/fallback y visibilidad completa de ruta y pins tras confirmar.

### Home con Lugares guardados y Recientes reales — 2026-10-05

- Home mantiene «¿A dónde vamos?» como acción principal. «Lugares guardados»
  muestra Casa, Trabajo y Favoritos en una fila compacta de 48 dp; los slots
  vacíos ofrecen agregar, los configurados seleccionan su destino directamente.
  Favoritos abre la colección real. No hay favoritos individuales ni Frecuentes
  dentro de Home.
- «Ver todos» abre subestados de gestión en el sheet existente: configurar,
  cambiar y eliminar Casa/Trabajo; ver, agregar y eliminar Favoritos. La elección
  reutiliza Search/resolve y selección de mapa. Volver conserva mapa/shell.
- `personalPlaces` añade una clave v1 independiente para Home/Work; persiste
  `SavedPlace` sanitizado completo, incluida imagen/categoría/región cuando
  existen, sin reescribir claves previas de Favoritos y Recientes.
- «Viajes recientes» muestra hasta tres destinos según el espacio útil. Su lista
  completa abre fuera del contenido Home. Cada fila usa media aprobada resoluble
  o el fallback semántico de `PlaceThumbnail`, sin imagen inventada. Tocar un
  reciente selecciona destino directamente. La confirmación sigue conservando
  imagen, categoría y metadatos disponibles.
- Sin cambios en mapa/basemap, top chrome, cámara/route-fit, sheet/snaps,
  bottom nav, pricing, TomTom/routing, matching ni Motion System.
- TypeScript, lint, suite 148/148, worklets 19/19, Expo Doctor 21/21,
  export Hermes Android/iOS y checks de splash, fixtures, release, paths y
  credenciales correctos. No hay cambio nativo ni EAS Build.
- PENDIENTE ANDROID FÍSICO: revisar densidad y scroll en tamaños útiles,
  media/fallback, persistencia entre reinicios y retorno desde gestión.


### Detalle cercano de landcover/landuse Passenger — 2026-10-05

- El estilo local Positron conserva el aspecto hasta z12. `landcover_wood` pasa
  gradualmente de `#ECF6EF` a `#D8EEDB` entre z13 y z16; se añaden fills para
  `class=grass`, `farmland` y `wetland`, con intensidad 35/55/75/100% en
  z13/14/15/16. Farmland y wetland conservan opacidad menor. Desde z14, grass
  distingue las subclasses documentadas `garden`, `park`, `recreation_ground`
  y `golf_course` con el verde principal. Desde z15, `landuse` aplica un wash
  tenue a `pitch`, `playground`, `stadium`, `theme_park`, `zoo` y `cemetery`.
- Las capas nuevas se insertan debajo de agua, vías y labels. Las capas originales
  mantienen orden, filtros y geometría; agua, vías, edificios, labels, ruta,
  Traffic, incidentes, pins y todo el shell no cambiaron. La selección de style
  custom y la exigencia de style productivo permanecen intactas.
- TypeScript, lint, suite 144/144, schema MapLibre, worklets 19/19, Expo Doctor
  21/21, export Hermes Android/iOS y checks de splash, fixtures, release,
  paths y credenciales pasaron. No hay cambio nativo ni EAS Build.
- PENDIENTE ANDROID FÍSICO: comparar z13, z14, z15 y z16+ con tiles reales;
  comprobar riqueza de vegetación/recreación sin pérdida de legibilidad de agua,
  vías, labels, ruta, Traffic y pins. No se marca como validado en dispositivo.

### Cierre de basemap y top chrome Passenger — 2026-10-05

- Home mantiene mapa detrás de la status bar transparente con contenido oscuro. El
  lockup aprobado conserva 32 dp, proporción, ausencia de fondo y `level1`; su posición
  es left 16 dp y top `safeAreaTop + 14 dp`. Notificaciones conserva su comportamiento
  deshabilitado actual, sin badge, con 44×44 dp, right 16 dp, top `safeAreaTop + 8 dp`
  y `level2`. No cambian las posiciones del chrome de otras fases.
- La brújula de presentación Vima sustituye al ornamento nativo no personalizable:
  44×44 dp, right 16 dp, top `safeAreaTop + 64 dp` (12 dp bajo notificaciones), `level1`.
  Lee el bearing real y sólo aparece fuera del norte con fade de 160 ms. Reduced Motion
  conserva únicamente el fade permitido; orientar al norte usa el movimiento de cámara
  existente y se vuelve inmediato con reducción de movimiento. La acción sólo envía
  bearing 0, sin center, zoom, pitch, bounds ni padding.
- El Positron de OpenFreeMap que ya se utilizaba se incorpora localmente con sus licencias.
  `basemap.ts` cambia sólo colores de paint: urbano `#F7F8F7`, secundarias `#F5F6F7`,
  principales `#EBEBEB`, verdes secundarios `#ECF6EF`, parques `#D8EEDB`, agua `#BFDDF9`.
  Se conservan orden de capas, fuentes, filtros, etiquetas, opacidades y anchos. No hay
  overlays que tinten el mapa; ruta, pins y tráfico mantienen su estilo y prioridad.
  Otros estilos explícitos siguen siendo autoritativos y producción sigue requiriendo
  `EXPO_PUBLIC_MAP_STYLE_URL`; no se cambia proveedor ni se activa un fallback productivo.
- Sin cambios en sheet, bottom nav, clipping/radios/márgenes, oclusión de cámara,
  route-fit, navegación, matching o pricing. Sin dependencias ni configuración nativa nueva.

VERIFICACIÓN AUTOMÁTICA: TypeScript y lint limpios; suite 143/143; worklets 19/19;
Expo Doctor 21/21; schema de estilo MapLibre válido; export Hermes Android/iOS,
aislamiento de fixtures, pricing/servidor/paths y límite de credenciales del bundle
correctos. No requiere reconstruir el Development Build ni se ejecutó EAS.

PENDIENTE ANDROID FÍSICO: comprobar posiciones reales sobre status bar/notch, columna
notificaciones/brújula al rotar, fade con y sin Reduced Motion, legibilidad de verdes/agua
y contraste de ruta/pins/tráfico con tiles reales. No se marca como validado en dispositivo.

### Pulido visual Home/map shell — 2026-10-05

- Home centra la ubicación actual 14 dp más arriba mediante 28 dp de padding inferior
  adicional en el encuadre automático. Recenter usa el mismo desplazamiento respecto al
  viewport útil; route-fit conserva sus bounds y padding anteriores. No cambiaron la
  geometría edge-to-edge, safe area, clipping/radios, snaps ni navegación.
- El lockup oficial mide 32 dp de alto visible, conserva su ancho proporcional y posición,
  permanece sin chip/fondo y usa `level1`. Campos, chips y filas internas del pasajero usan
  `level1`; VimaRideSheet conserva `level2` y los controles flotantes usan `level2`.
- El control compacto de capas mide 44×44 dp con icono de 24 dp, fondo blanco y pressed
  `#F7F8F7`. El press scale aprobado sigue en 0.98 y Reduced Motion lo deja estático.
  El CTA flotante de ubicación conserva su geometría y también usa ese fondo pressed.
- Acción primaria, estado activo y origen usan verde `#00D68F`; ubicación/recenter y
  mensajes informativos del mapa usan azul `#3B82F6`; alertas continúan ámbar
  `#F59E0B`; controles neutros y tabs inactivas usan graphite `#2A2E2D`; destino y
  peligro conservan rojo `#FF3830`. Bottom nav sólo pinta Inicio activo en verde.
  El renderer, RouteLayer, Traffic, TomTom y contratos no cambiaron.

VERIFICACIÓN AUTOMÁTICA: TypeScript y lint limpios; suite 139/139; worklets 18/18;
Expo Doctor 21/21; export Hermes Android/iOS, splash y aislamiento de fixtures y
pricing/servidor correctos. La validación visual en dispositivo sigue PENDIENTE.

PENDIENTE: verificar en Android físico el centrado visual de Home/recenter (+14 dp), la
presencia y separación del lockup, la interactividad de controles, la profundidad de
superficies, la lectura semántica de iconos y Reduced Motion. No se ejecutó EAS Build;
los cambios son JavaScript/estilos y no exigen reconstruir el Development Build.

### Mapa Passenger edge-to-edge y fit horizontal simétrico — 2026-10-05

Esta decisión sustituye la status area carbón/light y la reserva superior sólida descritas
en la sección histórica siguiente. El mapa empieza en el top del root y se extiende detrás
de la status bar, que el proyecto Android generado ya configura transparente con
edge-to-edge. Expo StatusBar usa contenido oscuro. No hay scrim: el basemap de desarrollo
es claro y el contraste real sobre tiles queda pendiente de comprobar físicamente.

- `MapViewportClip` conserva inset lateral de 4 dp, radios superiores 24 dp y clipping.
  No hay spacer previo de `safeArea.top + 4 dp` ni nueva barra blanca. El logo, notificaciones,
  Back, pill y avisos superiores suman mecánicamente ese desplazamiento a su posición dentro
  del mapa; su ubicación física respecto a la pantalla permanece igual.
- El mapa gana el área superior, mientras el cálculo del sheet usa el alto equivalente al
  anterior (`mapHeight - safeArea.top - 4 dp`). La base gestual, snaps, ancho completo y
  posición física del sheet se conservan. La oclusión superior de Camera suma el mismo
  desplazamiento de marco: el clearance físico vertical, el padding inferior y el segundo
  fit mantienen su resultado previo. Los controles flotantes conservan sus posiciones.
- `fitRoute.padding.left` y `.right` usan exactamente un valor común:
  `max(padding.left, padding.right, passengerPinClearance.side)`. Ni MapControls, ni el
  menú de capas, ni LocationCTA alteran ese padding lateral. El clearance del pin permanece;
  no cambian bounds, geometría, lifecycle, timings, easing o Reduced Motion.

VERIFICACIÓN AUTOMÁTICA: TypeScript y lint limpios; suite completa 136/136; worklets
18/18; Expo Doctor 21/21; export Hermes Android/iOS y aislamiento de fixtures y
pricing/servidor correctos. Las pruebas de mapa/shell y flujo Passenger confirman simetría
con capas cerradas y abiertas, independencia de LocationCTA, padding vertical, segundo fit,
safe chrome y sheet persistente. La inspección Android física sigue PENDIENTE.

PENDIENTE ANDROID FÍSICO:

1. Mapa visible detrás de hora, señal y batería.
2. Status bar totalmente transparente.
3. Iconos y texto del sistema oscuros.
4. Sin barra carbón.
5. Sin barra blanca.
6. Márgenes laterales actuales intactos.
7. Radios superiores de 24 dp intactos.
8. Logo y notificaciones separados de los iconos del sistema.
9. Pill separado de los iconos del sistema.
10. Home correcto.
11. Search correcto.
12. Confirmación correcta.
13. Ruta horizontalmente centrada.
14. Espacio visual izquierdo y derecho equivalente.
15. Abrir el menú de capas no desplaza la ruta.
16. Ambos pins completos.
17. Fit vertical visualmente igual al anterior.
18. Segundo fit visualmente igual al anterior.
19. Pan y recenter sin regresión.
20. Reduced Motion sin regresión.

No se modifica configuración nativa ni dependencias. No se ejecuta EAS Build; este cambio
de JavaScript/estilos no exige reconstruir el Development Build vigente.

### Chrome de confirmación y navegación Home-only — 2026-10-05

Esta sección reemplaza únicamente la regla histórica de visibilidad de bottom nav descrita
más abajo. El mapa, sheet, medición, cámara y route-fit de `b7a8905` se conservan.

- La zona física de la status bar usa una superficie carbón `#0B0F0E` bajo los iconos claros.
  El espacio total previo al mapa sigue siendo `insets.top + 4 dp`; el gap exterior de 4 dp
  conserva el fondo del root. No se crea un header blanco ni una compensación vertical nueva.
- En confirmación real, «Confirma tu viaje» se muestra en un pill blanco flotante sobre el mapa:
  centrado en el viewport completo, 12 dp desde el inicio útil del mapa, 40 dp de alto,
  padding horizontal 16 dp, radio 999, Inter 600 de 16 dp en carbón y elevación aprobada
  nivel 1 (offset Y 2, blur 8, carbón al 6%). El título sale del chrome superior, donde
  permanece el botón de regreso. El pill no reserva altura ni remonta MapLibre o el sheet.
- La oclusión superior considera el extremo inferior del pill junto al chrome existente y
  su separación de 12 dp. En esta geometría, el chrome de 56 dp ya cubre el pill de 52 dp:
  `topOcclusion` permanece en 68 dp, sin sumar de nuevo safe area ni gap. El segundo fit
  después de confirmar ubicaciones sigue usando el sheet realmente medido.
- La bottom nav Inicio/Viajes/Pagos/Perfil aparece sólo en Home normal, sin destino ni field
  activo. Desaparece en Search, selección/reviewing, confirmación, solicitud, matching y
  asignación; reaparece al volver a Home. Fuera de Home no deja una altura reservada y el
  contenido del sheet conserva protección inferior con `insets.bottom`. Usa las transiciones
  ya existentes, sujetas a Reduced Motion.

VERIFICADO AUTOMÁTICAMENTE: TypeScript y lint limpios; suite completa 136/136; worklets
18/18; Expo Doctor 21/21; export Hermes Android/iOS y aislamiento de fixtures y
pricing/servidor correctos. Las pruebas de shell comprueban status, dimensiones del pill,
visibilidad, oclusión sin duplicar insets, layout, segundo fit, retorno a Home, persistencia
de mapa/sheet y modo Reduced Motion. La verificación física Android sigue PENDIENTE.

PENDIENTE ANDROID FÍSICO:

1. En confirmación, status area carbón `#0B0F0E`.
2. Hora, batería y señal claras.
3. Gap superior de 4 dp intacto.
4. Mapa con su radio superior actual.
5. Sin barra blanca.
6. Pill pequeño «Confirma tu viaje».
7. Pill centrado en el viewport.
8. Pill a 12 dp del top útil del mapa.
9. Ruta y ambos pins visibles.
10. Sin bottom nav en confirmación.
11. Sheet a ancho completo.
12. En Home, pill ausente.
13. En Home, bottom nav visible.
14. Bottom nav absorbe el inset inferior.
15. Mapa y sheet permanecen montados.
16. Al entrar a Search, nav desaparece.
17. En reviewing, nav permanece oculta.
18. Al confirmar, nav permanece oculta.
19. Al volver a Home, nav reaparece.
20. Reduced Motion conserva el comportamiento esperado.

No hay cambio nativo, dependencia ni configuración Expo; no se ejecuta EAS Build ni se
requiere reconstruir el Development Build por este ajuste de JavaScript/estilos.

### Safe area, viewport y movimiento del fit — 2026-10-05

Esta decisión sustituye el margen de mapa de 16 dp descrito en la sección histórica siguiente.
El video Android `51842.mp4` sirvió para identificar el mapa bajo la status bar, el sheet
inset y el salto de cámara; no es una prueba física de los cambios de esta rama.

- El root conserva `#F6F7F8`. Un espacio real de `insets.top + 4 dp` antecede la superficie:
  MapLibre ya no ocupa la status bar. Dentro de la superficie, sólo `MapViewportClip` aplica
  4 dp a cada lado y radios superiores 24 dp, con clipping y contenedor nativo no colapsable.
  No hay gap inferior equivalente.
- `VimaRideSheet` queda superpuesto a ancho completo y mantiene sus gestos, snaps y reglas
  de altura. La bottom nav permanece fuera del mapa y a ancho completo, con visibilidad e
  inset inferior anteriores. Logo y notificaciones flotan a 8 dp del nuevo comienzo del
  mapa; la safe area superior no se suma nuevamente a su posición ni al padding de Camera.
- `topOcclusion` representa sólo chrome dentro del mapa más su separación. El fit añade
  clearance derivado del tamaño, rotación y entrada del pin existente para conservar
  completos origen y destino. Su padding inferior toma el sheet medido; reserva la CTA
  «Tu ubicación» sólo cuando aparece, y la reserva lateral incluye el control del mapa o
  su menú expandido sólo cuando está abierto, más el ancho del pin. Margen externo, gap
  superior, safe area y nav no son padding interno.
- La intención temprana sigue siendo única por quote/draft válida, espera la medición real
  y respeta Search y pan manual. Confirmar ubicaciones conserva una segunda intención tras
  el nuevo layout. No cambia geometría, bounds, routing ni RouteLayer.
- Diagnóstico del salto: `Camera` enviaba 420 ms a `setStop(bounds)` sin `easing`. En el
  código Android de MapLibre 11.4, `CameraStop` deja el easing en `NONE` cuando se omite y
  `CameraUpdateItem` llama `moveCamera` (inmediato) si `easing == NONE`, aunque la duración
  sea positiva. El fit y recenter normales ahora envían `easing: 'ease'`, opción nativa
  soportada; Reduced Motion sigue enviando `duration: 0`. No se cambió el token de 420 ms.

VERIFICADO AUTOMÁTICAMENTE: TypeScript y lint limpios; suite completa 135/135; worklets
18/18; Expo Doctor 21/21; export Hermes Android/iOS, aislamiento de fixtures y de
pricing/servidor correctos. Las pruebas de componentes y dobles MapLibre comprueban
separación de superficies, insets sin duplicación, padding medido/footprint, una sola
intención y políticas normal/Reduced Motion. No certifican clipping, duración percibida,
teclado ni encuadre real en Android.

PENDIENTE ANDROID FÍSICO (sobre esta rama):

1. Status bar completamente fuera del mapa.
2. Gap superior visible de 4 dp.
3. Gaps laterales visibles de 4 dp.
4. Radio superior de 24 dp y clipping de tiles/ruta/markers/traffic/vehicle.
5. Sheet hasta ambos extremos de pantalla.
6. Bottom nav hasta ambos extremos de pantalla.
7. Seleccionar destino.
8. Esperar la quote y la ruta.
9. Comprobar desplazamiento perceptible de cámara con los 420 ms vigentes.
10. Origen completo dentro del viewport útil.
11. Destino completo dentro del viewport útil.
12. Ruta completa visible sobre el sheet, sin oclusión de controles/CTA.
13. Pan/zoom manual: no vuelve a encuadrar la misma quote.
14. Nuevo destino/quote: nuevo fit automático.
15. Confirmar ubicaciones: segundo fit tras la nueva medición.
16. Reduced Motion: mismo encuadre final mediante snap.
17. Search/teclado: nav se oculta y el layout sigue utilizable.
Comprobar también status/navigation bar con botones y gestos y distintos insets.

Sin cambios nativos, dependencias ni configuración Expo. No se ejecutó EAS Build; esta
tarea no exige reconstruir el Development Build.

### Shell persistente y auto-fit reviewing — 2026-10-04

Implementado desde `b2a9c11`. Esta sección sustituye el shell anterior con header blanco,
SafeAreaView global y navegación Inicio/Favoritos; no cambia pricing ni reglas comerciales.

- Root normal `#F6F7F8`; superficie principal con margen horizontal 16 dp, radios superiores
  24 dp, sin borde, `overflow: hidden` y contenedor nativo no colapsable. `MapViewportClip`,
  MapLibre y `VimaRideSheet` siguen montados durante todo el flujo.
- Chrome flotante sobre mapa: lockup master izquierdo, sin fondo/chip/wordmark runtime;
  notificaciones 40 dp con icono existente de 24 dp, sombra y hitSlop hasta 48 dp. No existe
  boundary de notificaciones: está deshabilitado accesiblemente y sin badge ni navegación.
  El resto de fases conserva back/títulos sobre mapa, sin reservar una barra blanca.
- `useSafeAreaInsets`: top sólo en chrome; bottom sólo en nav cuando está visible. Al ocultar
  nav, el contenido del sheet protege sus acciones con el inset inferior. La superficie del
  mapa no recibe un SafeAreaView global. Insets/medición del chrome se incorporan una vez
  a la oclusión superior usada por fit y recenter/visibilidad de «Tu ubicación».
- Bottom nav externo al mapa: Inicio/Viajes/Pagos/Perfil, iconos 24 dp y labels 12 dp Medium.
  Sólo Inicio es funcional y seleccionado; los otros tres tabs están disabled, sin rutas ni
  handlers. Altura mínima 72 dp; crece si el inset inferior exige mantener hit targets de
  48 dp. Favoritos permanece dentro del flujo, sin tab inferior.
- Nav visible en Home/reviewing/confirm; se retira en cualquier field/Search, requesting,
  matching y assigned. Fade con timings vigentes, sin trasladar el mapa ni remount de
  mapa/sheet. Reduced Motion conserva aparición simple y la política de Camera existente.
- `usePassengerRouteFit` emite un RouteFitIntent por identidad estable de quote/draft al
  llegar una ruta válida durante reviewing. Incluye origen, todos los puntos LineString o
  MultiLineString y destino. Sólo valida el candidato de cámara; no modifica route payload.
- El fit espera mapa listo, layout de la superficie acorde al nav, medición natural de
  contenido/header y altura visible REAL de la composición actual, al terminar su snap.
  Las mediciones tienen clave de composición; callbacks obsoletos no autorizan un fit.
  Sólo se remonta contenido medido, nunca mapa ni sheet; escribir o recibir quote tardía
  durante Search no reemplaza el input ni roba cámara.
- Confirmar ubicaciones conserva una intención independiente y espera el layout real de
  confirmación. No reutiliza altura de reviewing. Cada intención captura su altura real;
  Camera/fitBounds vigentes consumen una secuencia una sola vez. No hay polling, timers,
  nuevos cálculos de bounds ni refit por pan, tráfico, sheen, renders o cambios menores de
  altura. Una nueva quote/draft habilita otro fit temprano; cada pulsación de Confirmar
  habilita sólo su segundo fit.
- Padding interno: sheet real y chrome superpuesto, más reserva existente de controles.
  Ni los 16 dp exteriores ni la barra inferior se suman dentro del mapa. Incidentes se
  colocan bajo el chrome, y LocationCTA considera la oclusión superior nueva.
- Sin cambios en PricingEngine/Config, endpoint de quotes, priced/unpriced/TTL/idempotencia,
  TomTom/routing/route_unavailable, RouteLayer/routeGeometry, matching, ranking, pagos,
  master assets, tokens Visual/Motion, Camera ni reglas/gestos/snaps de VimaRideSheet.

Validaciones: TypeScript y lint sin errores/warnings; suite completa 134/134; worklets
18/18; Expo Doctor 21/21; export Hermes Android/iOS e aislamiento de fixtures/servidor
correctos. Continúan los avisos previos de MODULE_TYPELESS_PACKAGE_JSON y deprecación
react-test-renderer. Se revisaron siete composiciones mediante proyección HTML local
con dobles nativos, sin certificar Yoga, rasterización de mapa o Android físico.

No hay cambios nativos, dependencias ni config Expo. No se ejecutó EAS Build ni se generó
APK; esta tarea no requiere un Development Build nuevo.

PENDIENTE ANDROID FÍSICO (no marcado como probado):

1. Home: logo izquierdo sin chip, notificaciones sin badge, fondo exterior, margen/radio y
   clipping real de tiles/markers/route/traffic/vehicle.
2. Search: nav desaparece, recupera espacio, teclado/foco correctos; cerrar restaura nav y
   selección sin remontar mapa/sheet.
3. Seleccionar destino y esperar ruta SIN Confirmar: fit reviewing incluye ambos pines y
   toda la ruta sobre el sheet, con padding real.
4. Pan/zoom después del fit: cámara no regresa sola; nuevo destino/quote habilita un nuevo fit.
5. Confirmar ubicaciones: esperar nueva altura; segundo encuadre correcto sin repeticiones.
6. Recenter/LocationCTA, incident card y back interno en la nueva superficie.
7. Reduced Motion: mismos encuadres, sin animación espacial prolongada.
8. Safe areas: status bar, navegación Android de botones/gestos, distintos insets y teclado;
   landscape únicamente si lo admite la configuración vigente.

### Refinamiento de composición, ruta y ubicación contextual — 2026-10-04

Esta ronda sustituye las decisiones anteriores de origen verde, casing blanco y recenter
circular siempre visible. Los apartados fechados anteriores quedan como historial.

- Inicio presenta una única acción principal «¿A dónde vamos?» de 52 dp, atajos y recientes.
  El origen conserva sus estados y edición: acceso en el header y campos en selección/confirmación.
  Carga/error de ubicación quedan como aviso sobre mapa. Branding y assets no cambian.
- Barra inferior con Inicio y Favoritos reutiliza returnHome y la búsqueda vacía con Favoritos
  existentes. No crea rutas, tabs de Viajes/Pagos/Perfil ni funciones nuevas. Se oculta durante
  solicitud, matching y viaje asignado. Back Android mantiene su manejo interno anterior.
- Origen carbón en token/marker/campos; destino rojo. Markers nativos después de la ruta en
  composición, sobre las capas GL. La ubicación azul representa currentLocation real,
  nunca un origen manual; permanece disponible durante selección/confirmación.
- Ruta azul sobre Traffic sin borde blanco: sombra carbón y halo azul difuminados. Sheen
  en un único LineString continuo que recorre la ruta, con entrada/salida de opacidad;
  sin extremos redondos independientes por cada segmento ni conectores inventados entre
  partes desconectadas. Geometría base, routing, fit y basemap conservados.
- «Tu ubicación» centrado sobre el sheet sólo cuando la proyección nativa queda fuera del
  área visible útil. Se espera el fin del movimiento y 150 ms de estabilidad; histéresis
  de 8/24 dp e invalidación de respuestas tardías evitan parpadeos. Sin polling ni comandos
  de cámara por observar visibilidad. Mantiene recenter explícito, busy y confirmación nativa.
- VimaRideSheet informa su altura visible durante drag/snap; header, barra inferior y safe
  areas quedan fuera del contenedor del mapa. Se comparan coordenadas locales en dp.
- Entradas compartidas inmediatas de cards/CTA/overlays: fade de 240 ms y desplazamiento
  de 4 dp; contenido entre estados de 6 dp. Reduced Motion suprime desplazamientos y loops,
  con fade simple. Pulso ubicación de 960 ms y opacidad menor, manteniendo núcleo opaco.
- No hay dependencias ni configuración nativa nuevas. Esta ronda no exige otro Development
  Build; sigue aplicando el requisito anterior de tener expo-image en el APK instalado.

Verificación: TypeScript y lint sin errores ni warnings; suite completa 127/127; worklets
18/18; Expo Doctor 21/21; export Hermes Android/iOS correcto. Permanecen los avisos
no bloqueantes existentes de Node MODULE_TYPELESS_PACKAGE_JSON y react-test-renderer.
Revisión de siete composiciones mediante proyección HTML de componentes/dobles nativos,
con animaciones en su estado final. No certifica Yoga ni rasterización MapLibre.
Pendiente físico Android: contraste halo/Traffic ON, continuidad del sheen, prioridad de pins,
CTA al pan/zoom/drag y bordes/safe areas/teclado, legibilidad de la nueva barra y Reduced Motion.
El style productivo final sigue pendiente de aprobación; se conserva la configuración vigente.

### Dirección visual luminosa Passenger P0 — 2026-10-03

- Nueva [referencia principal de UI/UX](design/PASSENGER_VISUAL_DIRECTION_2026-10-03.md)
  conservada en docs/design/references, con exclusión expresa de su branding. Logo, lockup,
  splash nativo y demás assets Vima no cambian. Acceso/login sigue sin pantalla/contrato;
  no se añade a partir del board ni se crean tabs, categorías o acciones nuevas.
- Acabado centralizado en `design/presentation.ts`: cards blancas, fondos neutros, bordes
  suaves, lavados semánticos y sombras existentes; Inter con más aire entre líneas.
  Header, search pill 52 dp, resultados, selección y sheet comparten ese lenguaje.
  CTA pasajero verde oscuro sólido, mínimo 56 dp, label legible en disabled/loading,
  secundarios táctiles y acciones con iconos de la misma familia existente.
- Confirmación conserva las tres métricas: precio con énfasis sólo cuando existe,
  estado sin precio legible y pago ausente explícito; sin chevron que simule edición de pago.
  Matching conserva copy/estados y progreso, con anillos más discretos. Conductor conserva
  ETA/PIN/placa; avatar neutral por falta de foto en contrato, fallback de vehículo con icono
  y las acciones Llamar/Seguridad existentes, sin añadir Mensaje ni datos de identidad.
- Traffic usa trazo 2.5 dp al 60%, por debajo de ruta azul/casing blanco; ubicación con núcleo
  siempre visible, aro suave y pulso menor. Controles/incident card/toast comparten superficies.
  Cámara, geometría, basemap configurado, permisos y contratos siguen intactos. No se añade
  compass personalizado: no existía y requeriría una nueva acción de cámara.
- Motion contenido: control 0.98, halo ubicación 1.18, brillo ruta 0.16, rebote pin 0.5 dp;
  launch de app sale en 480 ms/8 dp sin esperas decorativas. Reduced Motion mantiene las
  reglas vigentes (launch fade 160 ms, sin loops/transformaciones espaciales); loading de
  botón conserva label estático y estado accesible busy. Sheet mantiene sus gestos/timings.
- Esta ronda no añade dependencias ni configuración nativa. No se genera APK. Sólo sigue
  siendo necesario reconstruir si el Development Build todavía carece del `expo-image`
  añadido en la ronda premium/media anterior.

### Contraste y acento secundario P0 — 2026-10-03

- Ruta pasajero azul `#2F80FF`, sobre casing blanco existente y por encima de Traffic.
  Geometría, fit, clipping y flujo animado no cambian; Reduced Motion conserva ruta completa
  sin highlight repetido. Origen verde, destino rojo y CTA/pricing/matching verdes se mantienen.
- Tokens aprobados accentBlue/Pressed/Soft/Glow incorporados al JSON autoritativo. Se usan
  en ubicación actual, controles activos, switches de capas, foco de Search, categorías
  informativas y toast. Recenter conserva su confirmación nativa y autodismiss; su loading
  muestra spinner con motion normal e icono estático con Reduced Motion.
- VimaGlyph sustituye aproximaciones de Views por Material Symbols regular, una familia
  consistente de 24 dp en header, controles y acciones P0. Se reutiliza la fuente local ya
  instalada por Expo Router, ahora declarada directamente y cargada con Inter antes del shell.
  Sin descarga runtime, nuevos módulos nativos ni modificación de assets de marca.
- Controles de 48 dp con superficies neutras, azul activo/pressed, elevación contenida,
  cierre de capas reconocible y divisor entre toggles. Sheet y paneles con borde/profundidad
  sutil; incidentes con cierre de la misma familia, datos separados y severidad disponible.
  No cambia ningún flujo, contrato live, backend, búsqueda, pricing ni regla funcional.
- No se ha validado en Android físico. Falta comprobar contraste sobre tiles live con
  Traffic ON/OFF, iconos a escala real, estados de controles y paneles con texto ampliado.
  El style productivo definitivo sigue pendiente. Esta ronda no exige otro APK; si el build
  todavía no incluye `expo-image` de la ronda anterior, continúa pendiente aquella reconstrucción.

### Corrección incremental Android P0 — 2026-10-02

- Volver desde revisión de ubicaciones o confirmación regresa a Inicio, conserva el origen
  y descarta el destino del borrador sin desmontar mapa/shell. Back de Android se consume
  sólo mientras el shell está enfocado; cierra Search/detalle/capas primero. No cancela
  viajes activos ni solicitudes pendientes ni sustituye su cancelación explícita.
- Recenter usa el padding vigente de cámara, incluida la altura medida del sheet.
  Header y safe area ya están fuera del contenedor del mapa y no se descuentan dos veces.
  Search mantiene su bloqueo automático y Reduced Motion sigue usando duración cero.
- Tap de un punto de incidente abre una tarjeta pequeña con categoría, descripción y
  magnitud del retraso disponibles en el tile Orbis. Se cierra con ×, back o toque en el mapa
  o contenido del sheet. No se inventan calles: el esquema de tiles no ofrece nombre de vía.
  No se añadió consulta Incident Details ni dependencias/configuración nativa.
  Esquema consultado: [TomTom Orbis Vector Incident Tiles](https://docs.tomtom.com/traffic-api/documentation/tomtom-orbis-maps/v2/traffic-incidents/vector-incident-tiles).
- Validación de esta corrección: TypeScript, lint y `npm test` (93/93) PASS.
  Pruebas de React con límites nativos simulados; pendiente comprobar back físico,
  recenter/encuadre y selección de incidentes live en Android real. No se generó APK.
  Persisten los warnings conocidos de Node sobre tipo de módulo y react-test-renderer.

- Shell persistente de pasajero con MapLibre y `MapViewportClip` externo. Search conserva el
  estado del viaje, oculta sólo ruta/destino/vehículo previos y bloquea ajustes automáticos de
  cámara. Recenter envía una intención explícita aun durante Search.
- Búsqueda local inmediata: Favoritos y Recientes privados versionados en SQLite/KV, catálogo
  curado Vima Local, cache breve y una lista mezclada. Suggest se inicia tras 200 ms y sus
  respuestas obsoletas se descartan. Estado vacío muestra Favoritos, Recientes, Populares y
  destacados en ese orden; sin resultados ofrece elegir en mapa o agregar lugar.
- Ranking regional explicable: alias de los siete municipios iniciales, respeto a geografía
  explícita, Geocoding para consultas de áreas/centros, sesgo local para consultas ambiguas.
  Identidad canónica estable y dedupe conservador por providerRef/mapping o alias explícito
  con comprobación espacial; sucursales legítimas permanecen separadas. Se conserva el
  seguimiento acotado de `discoverAction` y los journeys TomTom existentes.
- Selección manual por toque y contribución mínima con nombre, coordenada y referencia
  opcional. El aporte es `pending`, utilizable por quien lo creó, y no aparece como público.
  Gateway local con persistencia atómica, idempotencia, rate limit y área de servicio
  configurable, sin moderación ni infraestructura productiva.
- Popularidad agregada por día y región desde `place_selected` y `destination_confirmed`;
  `trip_completed` existe sólo en contrato. Queries no generan señales. Endpoint de discovery
  devuelve popular real, o vacío si aún no hay señales, y catálogo curado destacado.
  Archivo runtime ignorado por Git; dedupe actor/día en memoria con TTL, eventos idempotentes
  acotados. Al reiniciar gateway, el agregado persiste pero la dedupe de actor en memoria
  comienza de nuevo; no se guarda un historial actor→lugares.
- Controles flotantes compactos Recenter y Capas. Tráfico e Incidentes son dos preferencias
  locales independientes, ambas OFF por defecto. Fuentes/capas vectoriales nativas MapLibre
  apuntan a TomTom Orbis Traffic v2; incidentes agrupa accidentes/cierres/obras. Credencial
  de display `EXPO_PUBLIC_TOMTOM_DISPLAY_KEY` separada de `TOMTOM_API_KEY` del gateway;
  falta de display key deshabilita los toggles y no presenta datos ficticios. La clave se
  adjunta sólo a solicitudes `api.tomtom.com/maps/orbis/` mediante header nativo.
- Pins con entrada mediante transform/opacity, pulso sutil de ubicación y ruta GeoJSON con
  revelado progresivo; Reduced Motion elimina movimiento espacial/loop y muestra la ruta
  completa con fade breve. `VimaLaunchSurface` usa el lockup de splash aprobado sobre blanco
  (mismo fondo que native splash), pulso uniforme de 720 ms y salida fade/slide de 720 ms
  iniciada al estar listo el mapa. Reduced Motion: crossfade 160 ms. Native splash 183 dp intacto.
- Basemap DEV OpenFreeMap Positron sigue siendo sólo fallback cuando falta el style configurado;
  producción continúa exigiendo `EXPO_PUBLIC_MAP_STYLE_URL` explícita.

### Motion y pricing P0

- Núcleo de ubicación azul con opacity 1, anillo exterior 720 ms + descanso 1900 ms.
  El loop se cancela al perder foco/foreground o activar Reduced Motion. Pines con
  entrada/rebote 420 ms y halo breve; incidentes con transición nativa 600 ms, sin loop.
- Ruta con reveal inicial 720 ms y highlight discreto A→B cada 3800 ms. Base estable,
  índice geométrico cacheado y sólo ventana pequeña serializada por worklet; sin reroute,
  sin React por frame. Reduced Motion: ruta completa con fade, sin repetición.
- Recenter con escala/halo y confirmación sólo desde evento nativo de cámara terminada
  en la coordenada solicitada. Tap/pan cancela el feedback pendiente. Capas: transición
  240 ms (token próximo al board), switches y menú con feedback. Botones con verde Vima,
  pressed/disabled/loading; foco de field y profundidad leve del sheet, sin cambiar snaps.
- PricingEngine puro, config externa/versionada, clasificación por polígonos del servidor,
  URBANO/REGIONAL/overrides, centavos enteros y aritmética racional BigInt con redondeo final.
  Store en memoria con TTL 300 s por defecto, conflicto/idempotencia concurrente y cleanup.
- POST /v1/passenger/quotes compone Routing y Pricing. Sin tarifas/config/región válida
  conserva routePreview unpriced; fallo de ruta se distingue. Móvil usa sólo ese endpoint,
  conserva quote válida tras reconexión y pide nueva revisión tras expiración.
- Gates pricing/payment/request separados. Tener precio no activa matching live ni
  asigna Efectivo. Sin tarifas sintéticas en producción. Ver [Pricing P0](PRICING_P0.md).

### Acabado premium y media opcional P0 — 2026-10-02

- `Confirmar ubicaciones` emite una intención única de encuadrar origen, geometría completa
  y destino cuando llega una ruta válida y se mide el sheet. El fit usa el padding real del
  viewport del mapa, incluida la altura del sheet y el espacio de controles; no se dispara
  por escribir en Search. Reduced Motion mueve la cámara sin animación.
- RouteLayer añade un casing blanco debajo de la ruta Vima para separarla visualmente del
  tráfico verde; su trazo base y flujo aprobado permanecen. Recenter confirma sólo al acabar
  el movimiento nativo; el toast no bloquea toques y desaparece automáticamente en ~1 s.
  Controles y superficies usan bordes/profundidad sutiles de los tokens existentes.
- La tarjeta de incidentes traduce las categorías reales conocidas del tile Orbis y usa
  `Incidente vial` para valores desconocidos. Solicita `es-ES` a TomTom; si upstream devuelve
  una descripción en inglés no reconocible, se omite. Sólo presenta severidad disponible;
  el tile no trae una calle legible. La UI P0 nueva queda en español.
- `PlaceImageRef` lleva una referencia estable separada de `canonicalPlaceId`.
  `PlaceThumbnail` ocupa 48 px fijos en resultados, Favoritos, Recientes, Populares y Vima
  Local, con icono de categoría siempre disponible y `expo-image` para media válida, caché
  memory-disk, clave por asset/versión y reciclaje por lugar. Search/ranking no esperan imagen.
- El gateway puede cargar un manifiesto revisado desde `VIMA_PLACE_MEDIA_DIR` fuera del repo
  y servir sólo WebP `thumb.webp` asociado a un Local Place verificado mediante
  `GET /v1/media/place-images/:assetId/thumbnail`. Rechaza IDs/rutas inválidas, enlaces
  simbólicos, archivos ausentes/corruptos y versiones no coincidentes. El manifiesto guarda
  propietario, fuente, licencia, fecha, versión y atribución opcional. No hay upload ni
  fotos TomTom/Google. Ver [Media P0](PLACE_MEDIA_P0.md).
- Pricing P0 preexistente se conserva: quote autoritativa y gates independientes. La UI
  presenta el precio disponible con más jerarquía, o `Precio no disponible` sin guion
  sustituto; pago no configurado tiene presentación neutra. Sin config comercial sigue
  habiendo ruta/distancia/duración y no se habilita la solicitud live.

## VERIFICADO AUTOMÁTICAMENTE

- Dirección luminosa: suite completa 122/122; TypeScript/lint, worklets (17 archivos),
  splash y Expo Doctor 21/21 OK; exportación Hermes Android/iOS e aislamiento release/fixtures.
  Doctor necesitó acceso de red fuera del sandbox. Se conservan warnings no bloqueantes
  conocidos de Node sobre tipo de módulo y de react-test-renderer.
- Revisión visual de siete composiciones mediante proyección HTML de componentes/fixtures,
  con Inter y Material Symbols locales. No verifica Yoga, mapa ni Android real. Pendientes:
  contraste sobre Traffic ON/OFF, text scaling, teclado/safe area, panels/snaps, lectura de
  PIN/ETA/precio, estados sin precio/pago/fotos y motion/Reduced Motion en teléfono.

- Ronda de acento: TypeScript, lint, `npm test` 121/121 y worklets en 17 archivos OK.
  Pruebas de ruta verifican azul/casing sobre Traffic, geometría invariable y Reduced Motion;
  controles mantienen hit targets/feedback y media conserva icono ante error. Se inspeccionó
  una lámina de los 23 glifos renderizados desde la fuente local; no equivale a render Android.
  Exportación Hermes Android/iOS OK, incluida la fuente. El sandbox bloqueó inicialmente
  `hermesc.exe`; el reintento autorizado pasó. No se generó APK ni se ejecutó EAS.

- Tests unitarios/integración de geoespacial, ranking, dedupe, persistencia, contribuciones,
  señales, cámara Search/Recenter, clipping estructural, capas, Reduced Motion y launch surface.
- Esta ronda premium/media: `npm test` 121/121, `npm run test:gateway` 28/28,
  TypeScript y lint OK; `check:worklets`, `check:fixture-isolation`, `check:splash`,
  Expo Doctor 21/21 y exportación Hermes Android/iOS con aislamiento release OK.
  El primer Doctor y el primer Hermes export chocaron con restricciones de red/ejecutable
  del sandbox; los reintentos autorizados pasaron. `TOMTOM_API_KEY` no está disponible,
  por lo que el smoke live no se ejecutó. Tests de componentes y WebP usan dobles/fixture;
  la fidelidad visual y decodificación de fotos reales requieren Android físico.
- Validación anterior de motion/pricing: `npm test` 111/111 y `npm run test:gateway` 23/23;
  TypeScript y lint OK. Worklets transformados en 17 archivos; Expo Doctor 21/21,
  aislamiento de fixtures y pricing/servidor, check:splash y exportación Hermes
  Android/iOS OK. Expo config resuelto conserva owner, EAS projectId e identificadores.
  El primer export falló por permiso sandbox sobre `hermesc.exe`; el reintento autorizado pasó.
  Bundles sin `TOMTOM_API_KEY`, tarifas sintéticas ni paths personales/del adapter servidor.
  El export usa un temporal relativo exclusivo del proceso para que Hermes no incruste
  la ruta del perfil del desarrollador. Los tests de componentes usan
  dobles nativos; no certifican render de tiles/Fabric en un teléfono.
- La ronda premium/media anterior añadió `expo-image` y su plugin, por lo que aquel Development Build debe
  reconstruirse para comprobar miniaturas. No se generó otro APK. El resto del bloque es
  código/estilos y no modifica splash.

## VERIFICADO TOMTOM LIVE

- Evidencia anterior: Plaza, Terminal, geocoding, reverse y routing con tráfico respondieron.
  El smoke anterior de CU UAEM exigía un Discover intermedio indebido; el adapter corregido
  aún requiere repetición con `TOMTOM_API_KEY` presente en este entorno. No se preservan
  respuestas raw ni se marca cobertura nueva sin consulta real.
- En esta ronda motion/pricing se omitió el smoke live porque `TOMTOM_API_KEY` no estaba
  disponible. Los tests de gateway usan respuestas controladas, no verifican cobertura live.

## PENDIENTE ANDROID FÍSICO

- Driver location bootstrap: comprobar `Disponible → Localizando… → AVAILABLE`,
  que `/v1/driver/state` expone coordinate/receivedAt reales, el mapa centra la
  última muestra y un Passenger SEARCHING genera oferta. Verificar además permiso
  lento/denegado, watchdog sin señal, background/foreground, TTL 60 s → LOCATING
  y recovery tras restart. Automatizado; aún no probado en dos teléfonos.

- Revisar pulse con núcleo siempre opaco; ruta repetida suave sin parpadeos; controles, launch
  con mapa rápido/lento, Reduced Motion y pausa al pasar a background. Comprobar precio
  con config aprobada, preview sin config y expiración con revisión explícita.
- Confirmar que los Marker nativos no escapan de `MapViewportClip`; pan/zoom, Search lock,
  Recenter, restauración tras cancelar Search, composición de controles y teclado.
- Revisar lista local/Suggest, Favoritos/Recientes, selección manual, aporte pending,
  Reduced Motion, motion de pins/ruta y transición native splash → launch → mapa.
- Render/colores/categorías de tiles Orbis Traffic/Incidents requieren clave y cobertura live;
  tests de código no equivalen a signoff visual. Desactivar `Tools button` del Development
  Client al tomar capturas.
- Verificar en el nuevo Development Build el fit de la ruta completa con sheet y controles,
  contraste ruta/Traffic ON y OFF, toast ~1 s, controles y tarjetas en español, pulso/flujo
  con Reduced Motion y thumbnails reales cuando existan imágenes aprobadas. Los tests usan
  dobles nativos y no equivalen a validación visual/física.

## PENDIENTE ASSETS MEDIA

- No hay archivos fotográficos propios/licenciados suministrados ni entradas publicables del
  manifiesto. Los dos Local Places verificados (Plaza Atlacomulco y CU UAEM Atlacomulco),
  junto con los resultados proveedor, siguen mostrando icono de categoría. Terminal,
  mercados, hospitales y demás sólo tendrán foto tras alta/licencia y verificación propias;
  no se inventan nuevos Local Places para media.

## PENDIENTE CREDENCIAL DISPLAY / STYLE

- Proveer `EXPO_PUBLIC_TOMTOM_DISPLAY_KEY` con permisos Map Display/Traffic para validar
  capas en Android. La clave servidor `TOMTOM_API_KEY` nunca entra al bundle móvil.
- Falta aprobar el style productivo `EXPO_PUBLIC_MAP_STYLE_URL` y grosores/opacidades por zoom.
  Los trazos de tráfico de este P0 son provisionales, no signoff del mapa final.

## PENDIENTE CONFIGURACIÓN COMERCIAL

- Proveer VIMA_PRICING_CONFIG_PATH sólo al gateway, con tarifas reales aprobadas y polígonos
  municipales, version/overrides/extras explícitos. Sin esta configuración live ofrece ruta
  sin precio. No existe configuración comercial ni tarifa por defecto en el repositorio.

## PENDIENTE INFRAESTRUCTURA PRODUCTIVA

- Configurar bounds reales de servicio (`VIMA_GEO_SERVICE_AREA_BOUNDS`) para aportes. Sin
  ellos el endpoint falla explícitamente; no se inventó un polígono operativo.
- Persistencia/agregación multiinstancia, moderación de aportes, autenticación, backend productivo de
  request/matching/pagos y release siguen fuera de P0. El dedupe actor/día actual es
  únicamente de proceso; un reinicio permite una señal nueva para el mismo actor/lugar/día.
- Ampliar ground truth regional sólo con evidencia verificable. Los casos Coppel, Hospital,
  Cinemex, Bodega, centros de Ixtlahuaca/El Oro, Teatro Juárez, Presa Brockman y negativo
  Walmart requieren verificación de entidad/tipo/municipio y cobertura live antes de
  incorporarse como expectativas de smoke. No se añadieron Local Places artificiales.

[Contratos y endpoints](TOMTOM_GEOSPATIAL.md) · [ground truth comprobado](ATLACOMULCO_GROUND_TRUTH.md) ·
[diseño aprobado](design/VIMA_VISUAL_MOTION_HANDOFF_FINAL_v1.md).
