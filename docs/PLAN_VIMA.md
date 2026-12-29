# Vima · Plan vivo del piloto Android

Objetivo inicial: completar un viaje con dos teléfonos, de la apertura al recibo, sin reiniciar ni requerir instrucciones externas. Escala de referencia de diseño: 100 pasajeros y 10 conductores, sin afirmar capacidad probada.

## Punto de partida · 29 diciembre 2026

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

- [ ] C1 Ensayar recuperación de cuentas, viajes y catálogo desde respaldo aislado. Verificar qué cubre la réplica Supabase, consistencia, reversión, RLS, auditoría y persistencia antes de migrar.
- [ ] C2 Administración web privada. Roles, aprobación de conductores y vehículos, documentos, vigencia, suspensión, catálogo moderado, incidencias, tarifas y zonas con historial. Métricas de viajes y finanzas.
- [ ] C3 Calidad. Medir batería, datos, consultas TomTom, errores y costos por viaje. Automatizar dos clientes y fallos de red. Extraer secciones de PassengerScreen por cambio probado, sin reescritura global.
- Después del piloto: pagos electrónicos, promociones, suscripciones, iPhone y expansión.

Historial y decisiones previas en [VIMA_PROGRESS.md](VIMA_PROGRESS.md).
