# Vima Android · primera prueba en dos teléfonos

La pasajera creó su cuenta con Google. Los videos muestran selección y cambio de ruta, oferta, recogida, inicio con PIN, estado en curso, cierre y consulta de historial. Un intento terminó con una incidencia de efectivo y el otro con efectivo recibido. Los teléfonos estuvieron detenidos. Los 0–1 m registrados corresponden al contexto de la prueba. Quedan pendientes el desplazamiento, el seguimiento en marcha y una recogida a distancia.

| Evidencia | Hallazgo y corrección |
| --- | --- |
| Passenger, parte 1 · 0:00 y 0:36–0:49 | El primer acceso muestra el timeout. El reintento abre el selector Google y crea la cuenta. Los registros del Gateway muestran preparación 200 en 4 ms, verificación 200 en 70 ms y registro 201 en 24 ms. El primer intento no dejó una solicitud de preparación en esos registros. Se repite sólo la preparación ante timeout o pérdida de conexión. El selector, la verificación y el registro siguen siendo una operación cada uno. |
| Passenger, parte 1 · 0:55–1:03 | Después del teclado y del permiso GPS, el panel cubre el mapa y la búsqueda queda arriba. /active respondió 200 en 23 ms. La posición fija de Home pasa a depender del tamaño nativo medido. Los paneles desplazables mantienen sus anclajes y Motion. |
| Passenger, parte 1 · 2:07–2:25 y reporte de tres rutas | Una tarjeta podía desaparecer si no encontraba un anclaje sin colisión. Se muestran todos los importes y tiempos sobre sus rutas cuando caben juntos. En caso de colisión, paneo o falta de proyección aparece un grupo compacto y centrado con la misma selección. El encuadre sigue incluyendo la geometría de todas las alternativas y ambos pines. |
| Driver, parte 1 · 1:17 y parte 2 · 0:00–0:22 | La ruta de recogida deja de aparecer al introducir el PIN y faltaba un recorrido para el viaje. El Gateway proyecta desde la cotización seleccionada el destino y el trazado durante IN_PROGRESS. Driver los recupera al reabrir. La cámara hace un encuadre inicial por fase. Se retiene el pan manual, el GPS y la ausencia de navegación giro a giro. |
| Passenger, parte 2 · 0:21 y 0:42 | «Cancelar viaje» procede hasta iniciar con PIN. Tras el inicio estaba deshabilitado aunque parecía una acción disponible. Se oculta en curso y se explica cómo pedir al conductor un cierre anticipado. Se conserva la restricción del Gateway. Las acciones de comunicación sin contrato dejan de ocupar el panel de producto. |
| Driver, parte 1 · 0:31–1:32 y Passenger durante recogida | La base clara perdía separación en calles y edificios. Se diferencian usos de suelo, vialidades y edificios con una paleta cálida en claro, teal y ámbar en oscuro. El tráfico fluido queda en segundo plano frente a demoras y cierres. La geometría, los proveedores y los interruptores siguen vigentes. |
| Passenger, parte 2 · 0:42–1:25 | Se compacta el estado repetido, se aclara la proximidad cuando el ETA redondea a cero y el cierre muestra la duración en segundos para trayectos de menos de un minuto. La incidencia de efectivo aparece con un estado inequívoco. |

## Ficha del vehículo

La ilustración del Honda sólo se muestra para el modelo y color registrados. La placa y los datos de la ficha vienen del Gateway. La imagen aparece como referencia y el sedán cenital del mapa permanece intacto. Una futura foto de unidad necesita un flujo de imagen autenticado o un recurso autorizado para esa unidad.

Recurso final [honda-city-2020-blue.webp](../assets/driver/honda-city-2020-blue.webp), 384 × 288, con transparencia. Se usó ImageGen integrado. La instrucción final fue conservar la silueta de catálogo en vista frontal de tres cuartos del Honda City 2020 y tomar de la fotografía adjunta únicamente el azul cobalto metálico vivo con reflejos celestes, sobre fondo transparente, sin el entorno, texto ni número de placa.

## UX y continuidad

La paleta se aplicó a la fuente vectorial real con el esquema MapLibre, siguiendo el flujo de edición de estilos de Maputnik. La interfaz usa los estados accesibles de Radio y los componentes Vima existentes, con el anclaje nativo separado de Reanimated cuando Home no admite arrastre. Las pruebas visuales y de integración reutilizan el renderizador y el Gateway local. Maestro sigue siendo la opción para automatizar un recorrido en un dispositivo. No hubo nuevas dependencias ni código de terceros.

En la segunda búsqueda de Passenger aparece una ferretería con «Catedral» antes de la catedral. Queda como caso de relevancia para revisar con las identidades y coordenadas del catálogo o del proveedor. La oferta Driver conserva los datos vigentes de recogida, ETA y temporizador. Mostrar destino y tarifa antes de aceptar requiere acordar qué información se expone.

## Verificación y publicación

TypeScript, lint, worklets, esquema MapLibre de la base y de las capas, export Android Hermes y aislamiento aprobados. La suite completa registró 482/483. El único fallo fue que el simulador de vistas intentó interpretar WebP como JavaScript. Se corrigió el simulador y se repitió su archivo con 3/3 aprobadas, incluida la prueba fallida.

El commit `2c2b6b3215d90f37670ac2bc76684bf05c264f64` está desplegado en Railway `e926bfac-b72d-4ddc-84d1-e21da9a8dc5f`, con `/ready` 200. Se conservaron las dos cuentas, las 18 solicitudes previas, la autorización Driver y las tarifas. Expo sirve la OTA `01a2b309-fd2f-7d59-a3f2-0c1e2e71622d` para Android en `product-access-preview`, runtime `0.0.3`, con el mismo bytecode del export validado. Sigue pendiente el recorrido físico con movimiento.
