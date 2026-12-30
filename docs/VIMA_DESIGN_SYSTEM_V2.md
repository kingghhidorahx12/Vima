# Vima · Diseño de viaje
- Conservar la tarjeta flotante de Inicio, la cresta simétrica y los controles de mapa cuadrados redondeados. Mantener las acciones principales fuera de zonas desplazables.
- Ubicación con pin fijo en el centro del espacio libre. El mapa se desplaza bajo el pin.
- En oferta distinguir minutos hasta la recogida de minutos, kilómetros y total estimados del servicio. No rotular el total como ganancia.
- Hitos con silueta sin placa de fondo. Verificar tamaño al acercar y alejar. Comprobar visibilidad de la guía, del sedán y de los controles en claro, oscuro, movimiento reducido y texto grande.

## Continuidad de viaje · Tarjetas y símbolos
- Inicio mantiene la cresta original. Las fases siguientes comparten un margen horizontal de 10 dp y dejan 10 dp libres debajo. Passenger reserva el hueco dentro del área medida para mantener el encuadre. Driver descuenta el hueco del viewport y lo suma al mínimo de acciones.
- Las ilustraciones de santuario, universidad y plaza son símbolos de MapLibre con tamaño constante de pantalla, sin placa, sobre las coordenadas verificadas. La selección del catálogo conserva el filtro previo por proximidad. Sin escala dependiente de zoom ni orientación del mapa.
- V de recogida y bandera de destino, ancladas por su punta. Mismo arte en el selector, resumen, oferta y mapa. Los botones mantienen etiquetas accesibles y el norte se distingue por color.
- 14 recursos derivados de lucide-static 1.96.0, licencia y créditos en assets/vima-mobility/LICENSE-Lucide.txt. Renderizados con @resvg/resvg-js 2.6.2 fuera del proyecto. Sin dependencias nativas nuevas. Ilustraciones y pines originales.

## Mapa de Inicio · Pulsación larga
En Inicio de pasajero, mantener un dedo levanta el pin. Soltarlo lo fija en la coordenada original, emite una onda y abre las opciones. Cancelar o añadir un segundo dedo descarta la preselección. Con movimiento reducido se omite la animación. Viajar aquí conserva la confirmación habitual. La consulta de dirección solo aporta texto. Se mantienen la moderación de lugares y la confirmación al reemplazar Casa o Trabajo.

Los 44 pictogramas usan siluetas transparentes con contorno blanco. Regenerar con scripts/map-pictograms.cjs desde la raíz con .validation disponible y NODE_PATH apuntando a las herramientas indicadas en el script. Lucide conserva su aviso en assets/vima-mobility/LICENSE-Lucide.txt. Resvg solo interviene al generar los PNG. No se modifican filtros, anclas ni prioridades de tráfico.
