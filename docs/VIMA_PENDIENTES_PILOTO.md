# Vima · Informe de pendientes del piloto

Corte del 30 de diciembre de 2026. Rama `codex/vima-passenger-trips-payments-p1`, código `3e8a976`. Android 0.0.5, canal `product-access-preview`, OTA verificada `01a2ca85-379c-7a29-942d-e865848c10ca`. Última suite registrada con 569 pruebas aprobadas. La actualización aún requiere comprobación en dos teléfonos.

**P0** bloquea cerrar el piloto. **P1** sigue en el desarrollo del piloto, en paralelo cuando sea viable. **P2** corresponde a la ampliación del servicio. Cada fila distingue lo disponible de la acción pendiente.

## P0 · Confirmar un viaje completo en Android

| Parte | Disponible en el código y la entrega | Evidencia que falta para cerrar |
|---|---|---|
| A1 · Apertura y sesión | Google en Android, restauración de cuenta y viaje, aviso sin internet y recuperación al volver la red. | Probar cuenta Google nueva y existente, sesión vencida, inicio frío y caliente, reintento y cambio de cuenta o rol. Medir por separado cuenta, identidad, recuperación y mapa. Abrir la app con un viaje activo sin red y confirmar que se recupera el mismo viaje. |
| A2 · GPS | La adquisición espera la recuperación del viaje. Hay diagnósticos de permiso, GPS apagado, imprecisión y demora. Android con permiso aproximado ofrece Ajustes y la recogida manual permanece disponible. | Probar ubicación aproximada → precisa, interiores/exteriores, GPS apagado/encendido, retorno desde segundo plano, llamada y bloqueo. Medir primera lectura y primera lectura válida. Revisar que un GPS tardío conserve el pin manual. |
| A3 · Búsqueda, pines y alternativas | Búsqueda con prioridad por cercanía, pines de origen y destino, rutas al confirmar y tarjetas superiores de tiempo y precio. La recomendación se apoya en los datos de ruta disponibles. | Probar Garis, la iglesia local, Bombatevi por su entrada real y otros trayectos cortos. Verificar encuadre en ambos ejes, zoom útil, todas las opciones seleccionables y concordancia entre tarifa ofrecida y ruta elegida. Confirmar que rojo y naranja prevalecen sobre verde en el mismo sentido cuando corresponda y que la jerarquía vial se mantiene al acercar o alejar. Revisar los 200 m de ajuste de recogida por separado de los 150 m de llegada Driver. |
| A4 · Solicitud y oferta | La oferta admite los dos tramos, sus estimados y encuadre conjunto cuando hay geometrías disponibles. Las ofertas inactivas quedan deshabilitadas. | Revisar señal intermitente al aceptar, oferta vencida, ausencia de conductores, cancelación del pasajero y reasignación antes del PIN. Confirmar que se ven recogida, destino, tiempo e importe y que no aparece un panel vacío al aceptar. |
| A5 · Conducción y seguimiento | Perspectiva de conducción desde la aceptación, incluido el PIN, y guía para recogida y destino. Hay avance de ruta, voz, salida de glorieta, aviso de llegada y recálculo local por desvío. Passenger presenta avance y antigüedad de ubicación con datos recientes. | Verificar Mustang blanco en mapa normal y sedán del color del conductor en guía. Comprobar orientación en giros y calles paralelas, vehículo por encima del trazo, tramo recorrido, cámara automática y exploración manual. Escuchar la voz en ambos tramos, con música, silencio y repetición. Probar último giro, desvío, zona rural y pérdida prolongada de red o GPS. Confirmar que Passenger conserva la última posición GPS aceptada en pausa y no salta al reconectar. |
| A6 · Llegada, cierre y efectivo | Aviso de llegada y pin con halo. El cierre pendiente se recupera y el conductor declara efectivo recibido o incidencia. En viajes nuevos elegibles, el cierre anticipado cobra el menor entre lo calculado por recorrido y lo acordado, según las reglas vigentes. | Hacer un cierre normal, una prueba de terminación anticipada y una pérdida de señal al confirmar. Verificar llegada, PIN, ausencia y cancelación cuando correspondan. Comparar estado, folio e importe en ambos teléfonos y confirmar que hay un único recibo. Verificar valoración desde el detalle de Viajes. |
| A7 · Avisos y seguridad | Android 0.0.5 incorpora avisos voluntarios. El pasajero puede compartir ubicación aproximada con enlace privado de corta duración durante el trayecto. Seguridad está disponible con mapa ampliado. | Confirmar notificación real con Vima cerrada y pantalla bloqueada, permiso denegado, cierre de cuenta y oferta vencida. Probar enlaces desde otro teléfono, revocación, vencimiento y final del viaje. Confirmar que cambiar de cuenta impide acceder al viaje anterior. |

### Primera prueba de mañana

1. Instalar o confirmar Android 0.0.5 y abrir Vima en ambos teléfonos. Con cuenta pasajera y conductor, confirmar GPS, pines, alternativas, las dos rutas de la oferta y su tarifa.
2. Hacer un recorrido real. Grabar ambas pantallas para revisar PIN, continuidad de cámara, voz, orientación, seguimiento y llegada. Hacer los cambios de permisos y red con el vehículo detenido.
3. Probar pérdida y recuperación de señal al cerrar. Confirmar el efectivo una vez y comparar recibos. Reservar otro viaje para probar cierre anticipado e incidencia sin confundir sus resultados.
4. Registrar versión, momento exacto, estado y comportamiento en cada teléfono. Dejar como pendientes las variantes que no se alcancen a probar.

## P1 · Desarrollo y acabado durante el piloto

| Parte | Estado y trabajo restante |
|---|---|
| B4 · Perfil Passenger | Hoy muestra identidad, tema, movimiento, avisos, sesión y el cambio de rol cuando corresponde. Agrupar cuenta, preferencias y ayuda. El nombre visible se puede editar y se indica si Google está vinculado. El servidor no conserva el correo de ingreso como parte del perfil. El acceso desde Perfil a Casa, Trabajo y Favoritos reutiliza el gestor existente para editar o eliminar. Falta comprobarlo en Android físico. Verificar acceso a permisos y gestión de sesión. |
| B4 · Cuenta Driver | Ya muestra vehículo, placa, modo, efectivo, incidencias y cálculo personal de combustible. La cuenta distingue habilitación y disponibilidad y ofrece acceso directo a los cobros. Falta verificar el diseño en Android. La corrección de datos ya genera un folio. La foto del piloto ya está en el Gateway privado. Falta verla con la sesión del titular en Android. Probar cambio de modo solo para la cuenta autorizada y su comportamiento con un viaje activo. |
| B4 · Viajes y Pagos | Ya existen historial, recibos y valoración desde detalle de Viajes. Probar valoración única, historial paginado e importes en ambos perfiles. Falta resolver repetir viaje con tarifa nueva y mejorar acceso al desglose, folio y soporte. Las miniaturas de trayecto histórico requieren geometría real. |
| B1–B3 · Identidad y accesibilidad | Ya se publicaron paisaje día/noche, espera animada, panel de cuatro montañas, mapa ampliable, indicadores y controles renovados. Revisar pantalla por pantalla en ambos roles y temas. Confirmar que el respaldo tenga la misma forma y proporciones, sin cruces visibles, y que las acciones críticas quepan en Android compacto, teclado y letra grande. Centrar estados y títulos donde ayude y conservar escaneables las direcciones y filas. Pulir continuidad al pasar de Inicio a búsqueda, rutas, oferta, PIN, llegada y pago. Comprobar movimiento reducido, sombras, hápticos, encuadres y animación del pin al levantar, arrastrar y soltar. |
| A3 y B2 · Cartografía y puntos de interés | Ya existen categorías, pictogramas, filtros, alta desde el mapa, propuestas moderadas, edición, baja y acceso vehicular separado. Probar alta, propuesta, aprobación, publicación y borrado entre dos cuentas. Verificar pines fijos respecto a la calle, tamaño gráfico estable, prioridad por relevancia al alejar y menú contextual al soltar, sin mover el mapa mientras se arrastra el pin. Confirmar que pulsar un lugar permite consultar y viajar ahí. |
| A3 · Catálogo por verificar | Cotejar Garis, la ficha escolar observada con subtítulo de terminal, cine y albercas según el catálogo real. Confirmar establecimientos y sus entradas antes de publicarlos. Conservar la lista de cinco referencias de gasolineras de los videos y revisar posibles duplicados. Los 23.99 MXN/l se usaron como referencia editable del conductor. |
| A7 · Soporte para usuarios | Ya hay reportes de viaje y de pago con folio y estados en una bandeja privada de terminal. Falta probar la atención física con dos cuentas y definir objetos perdidos, canales de contacto y bloqueo. Completar decisiones de contacto protegido, privacidad, retención y atención de GPS anómalo antes de abrir el servicio a desconocidos. |
| C2 · Administración privada | Hay moderación de lugares, gestión autorizada de conductor y un informe privado. Falta una consola para roles, revisión de conductores, vehículos, documentos y vigencia, incidencias, tarifas, zonas y auditoría. Definir quién puede ver y cambiar cada dato antes de incorporar documentos. |
| C1/C3 · Operación y calidad | Railway conserva los datos operativos. Supabase funciona como réplica y existe un ensayo aislado de recuperación. Verificar periódicamente respaldo y restauración. Medir errores, tiempos, batería, datos móviles, consumo TomTom y costo real por viaje. Automatizar los dos clientes y los fallos de red repetitivos. Separar módulos grandes por flujos verificados. |

## P2 · Decisiones de ampliación

- iPhone o PWA de pasajero. Probar login Google, permisos, instalación, recepción de avisos y viaje activo en ese canal antes de ofrecerlo.
- Definir reglas y UX de paradas, viajes para terceros, cambio de destino y programación. Revisar qué soportan los contratos vigentes antes de habilitar el producto o introducir cargos de espera y cancelación.
- Pagos electrónicos, promociones, suscripciones y expansión de zona. Dependen de cerrar efectivo, soporte y administración del piloto.
- Evaluar mejoras adicionales de cartografía y voz según la prueba. El seguimiento actual usa GPS y datos de ruta para presentación. Snap to Roads sigue fuera de la entrega. Cualquier propuesta requiere viabilidad, confianza, cuotas y costo comprobados.

## Referencias de continuidad

- [Plan vivo A1–A7, B1–B4 y C1–C3](PLAN_VIMA.md)
- [Seguimiento, videos y referencias de gasolineras](VIMA_PROGRESS.md)
- [Estado real y resultados del código](PROJECT_STATE.md)
- [Historial de publicaciones](VIMA_RELEASES.md)
- [Respaldo Supabase](SUPABASE_REPLICA.md)
