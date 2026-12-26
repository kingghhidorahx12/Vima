# Vima Design System V2

La iteración vive en `codex/vima-principal-roads-review-p1`, HEAD `2484d524`. Se retiró localmente el centrado general de ese commit. Los cambios V2 parten de la composición de `d999db8` y mantienen alineaciones específicas, como los títulos de acceso y el cierre del viaje.

## Inicio Passenger · Fondo suave

- La búsqueda agrupa lupa, texto y flecha en un único botón verde oscuro de día y menta de noche. Los accesos a Casa, Trabajo y Favoritos admiten otra fila si aumenta el tamaño del texto. El panel respeta el desplazamiento nativo y ocupa como máximo media pantalla útil o 300 dp, lo que resulte menor.
- Se anticipan dos destinos recientes. Los homónimos incluyen la dirección. «Ver todos» abre la lista completa cuando hay más destinos. La gestión de Casa y Trabajo está en Favoritos, bajo «Lugares guardados».
- El estilo vectorial incluido usa grises azulados, vías contrastadas, agua azul, vegetación verde y un relieve suave en las huellas de edificios para ambos roles. Se conservan las fuentes, la atribución, los nombres y la geometría. Se respetan los estilos externos.
- Solo el Inicio de Passenger incorpora símbolos desde zoom 14 para parques con nombre y ciertos templos identificados en la capa vectorial `poi`. Los rótulos del mapa tienen prioridad. Al salir de Inicio se retiran los símbolos sin remontar el mapa.
- Ilustraciones originales generadas con ImageGen para Vima. Se pidió un grupo de árboles y un templo de dos torres como miniaturas aisladas con fondo transparente. Exportes PNG en `assets/map/park` (28, 56 y 84 px) y `assets/map/temple` (44, 88 y 132 px). No representan la fachada exacta de un edificio. Sin bibliotecas nuevas.

## Cambios aplicados

- **Passenger.** La revisión presenta los pines. En confirmación, el mapa muestra las alternativas con etiquetas de tiempo y tarifa, líneas discontinuas para opciones secundarias y un borde de contraste en la ruta seleccionada. El marco de la etiqueta escala con el tamaño de texto del sistema. Si queda fuera del espacio útil o coincide con otra etiqueta, «Cambiar» permite seleccionar la misma cotización desde una lista accesible. «Avisos» muestra las incidencias disponibles para esa ruta.
- **Driver.** El asidero admite Expandir y Contraer mediante el lector de pantalla en paneles con varios puntos de anclaje. Usa los puntos y tiempos de movimiento existentes. El temporizador destaca los últimos diez segundos sin anunciar cada cambio. El campo PIN señala el foco. Las acciones operativas conservan sus límites y validación.
- **Componentes compartidos.** Avisos con color semántico en claro y oscuro, contraste en botones sólidos, acción ocupada sin pulsación y estado activo de Inicio visible sin mover la barra. Se reutilizan los tokens, glifos y hápticos de Vima.
- **Restauración Passenger.** Reintentar mantiene una sola validación en curso. Volver y desmontar cancelan la consulta de identidad. Una respuesta de una generación de sesión anterior queda descartada antes de montar la superficie protegida.

## Referencias y licencias

Se adaptaron patrones al código de Vima. No se incorporó código fuente de terceros ni se agregó una dependencia.

| Referencia | Licencia | Aplicación o decisión |
| --- | --- | --- |
| [React Native Reusables](https://github.com/founded-labs/react-native-reusables) | MIT | Variantes y estados de botones sobre `VimaButton`. Se mantiene la tipografía y los tokens existentes, sin incorporar su stack de estilos. |
| [RN Primitives](https://github.com/roninoss/rn-primitives) | MIT | Selección única con grupo y opciones de radio controladas. Los datos siguen llegando de la cotización vigente. |
| [Gorhom Bottom Sheet](https://github.com/gorhom/react-native-bottom-sheet) | MIT | Accesibilidad del asidero y desplazamiento por puntos de anclaje en `VimaRideSheet`. |
| [Maputnik](https://github.com/maplibre/maputnik) | MIT | Separación de trazo principal, borde y alternativas mediante capas nativas MapLibre. El editor web queda como referencia. |
| [Reanimated](https://github.com/software-mansion/react-native-reanimated) | MIT | Se reutilizan valores compartidos, efectos existentes y Reduced Motion. |
| [Storybook React Native](https://github.com/storybookjs/react-native) | MIT | Casos de error, selección y restauración en los renderizadores de pruebas existentes. |
| [OpenRide](https://github.com/adam-nelson/openride) | Apache-2.0 | Referencia de separación de responsabilidades. Vima ya tiene matching, posiciones y persistencia de viaje propios. |
| [Kova](https://github.com/rajkandula/uber-lyft-clone) | MIT | Referencia de flujos. Su stack web y sus contratos de datos no son compatibles con los de Vima. |
| [Namma Yatri](https://github.com/nammayatri/nammayatri) | AGPL-3.0 | Referencia arquitectónica para separar capacidad y rol activo. |
| [Valhalla](https://github.com/valhalla/valhalla) | MIT | Referencia de ponderación vial. Un motor adicional exige infraestructura y paridad demostrada de tráfico, accesos y precios. Se conserva TomTom. |
| [Maestro](https://github.com/mobile-dev-inc/maestro) | Apache-2.0 | Flujo declarativo local de restauración y Perfil, con selectores de la aplicación. [Referencia de comandos](https://docs.maestro.dev/reference/commands-available). |

Los patrones incorporados usan APIs locales compatibles con Expo 57, React Native, MapLibre y Reanimated vigentes. La integración evita introducir una nueva autoridad, cliente HTTP o caché de terceros.

## Continuidad hacia el primer viaje

- El checkout principal `qa/ab-android-20261016` contiene D1–D3, incluida la administración privada y el recorrido integrado de asignación, recogida, PIN, telemetría y efectivo con cuentas simuladas. Esa línea y sus cambios locales se preservaron. La rama de rutas y acceso Google requiere integrar esa autoridad de forma compatible antes de aprobar un Driver real.
- La rama activa sólo expone Driver en desarrollo y QA. Su decodificador Passenger exige un rating numérico y su lector de `auth-v1.json` v2 admite cuentas Google, pero rechaza perfiles Driver y recibos administrativos en el mismo store. El checkout D1–D3 amplía v2 con esa autoridad. La futura integración debe probar el store Google existente y conservar el `accountId` y sesiones. Verificar también el rollback antes de activar permisos, porque v1 no representa identidades Google.
- El orden documentado en `docs/DRIVER_PRODUCT_D3_AUDIT.md` del checkout principal requiere clientes que decodifiquen `rating: null`, Gateway con la autoridad vigente y operación administrativa privada. La publicación y aprobación quedan para una entrega autorizada. Los snapshots y la liquidación existente sustentan el cierre del viaje. Historial remoto, ganancias y pagos nuevos requieren contratos y permisos propios.
- El flujo `.maestro/passenger-account.yaml` requiere el APK productivo instalado, una sesión Passenger activa y ningún viaje en curso. Abre la app preservando datos, espera Home y comprueba Perfil y la versión. Ejecutar `maestro test .maestro/passenger-account.yaml` en un dispositivo disponible. Pendiente la ejecución nativa.
- En Android queda revisar claro y oscuro, texto grande, marcadores, selección y avisos, teclado e interacción con el panel Driver y TalkBack. El primer viaje real sigue pendiente.
