# Estado actual — 2026-12-20

## Primera · continuidad sobre V4
Cuarto corte. Cambios de ángulo y tap con repliegue. Probado con node --experimental-strip-types --test continuity.test.mjs (5 aprobadas). En 20 cruces se completó un solo redoble. Revisar la defensa de los corredores que cortan y la frecuencia de elecciones al touch. Comparar con diagnostics/phase-audit.mjs 4 5 y 5 5. Pendientes regresión completa y publicación.
Tercer corte. Rasgos físicos deterministas, reacción al tackle y postura de carrera. La muestra de 20 partidos (5 5) dio 12 intentos de 50:22, 4 aciertos, 202 quiebres y 181 tries. Revisar si el movimiento iniciado con el rival ya superado se cuenta como evasión. El redoble queda profundo por la velocidad del receptor. Prueba 1× en curso.
Segundo corte v5. La pesca lee la llegada antes de formarse el ruck. Hay penales en ambos sentidos y decisiones automáticas de scrum, palos, touch o tap. El 50:22 lee alcance y cobertura. En ocho partidos de desarrollo hubo 2 intentos deliberados y 2 aciertos, 61 quiebres y 153 penales. Revisar casos más amplios, redobles y presentación visual antes de integrar. Último corte arriba.

Primer corte v5. El registro v4 sigue disponible. Repetir phase-audit con 5 2. Se implementó la sincronización, canales y lectura del pod. En ocho partidos hubo 450 pases entre forwards y 347 pases detrás del pod. Revisar exceso de evasiones y ausencia de redobles completados. Siguen pendientes contacto, pie, movimiento y validación.

Base publicada 53f025cf2e2f, rama corcho/continuidad-xv. En prototypes/a1 ejecutar `node --experimental-strip-types diagnostics/phase-audit.mjs 4 2` para repetir ocho partidos (dos encuentros por cuatro planes). V4 dio 2599 tackles, 71 quiebres registrados, 239 evasiones, 89 pescas, 105 penales (45 palos, 50 touch, 10 rápidos), 8 aciertos 50:22 en 25 intentos deliberados. Los 323 PULLBACK solo clasifican pase de forward a back por profundidad, sin comprobar el pod. La salida del ruck elige al 9 o al 10. Revisar relevo, sincronización, línea defensiva, pesca y pie, luego movimiento y prueba 1×. Conservar el registro de V4 al cambiar de modelo.

## Primera · motor XV v4

Rama corcho/lectura-xv, código 6b058a98813cd689d384ce85f1ce2bad218786d2, continuación de la v3 de 37c044fd7dcd. [Cambios, pruebas, capturas y pendientes](docs/MOTOR-XV-V4.md). Se probaron seis encuentros comparables, otros 32 partidos y dos recorridos de Canvas. Consultar CI y Pages para confirmar el estado de integración. La publicación se hace por PR hacia corcho/playable-consolidation, sin tocar main. Comparar urba-build con los primeros doce caracteres del merge publicado.

## Primera · motor colectivo v3

Los nuevos partidos dirigidos usan `rugby-spatial-v3`. El informe recompone los partidos anteriores con su versión original. Se integraron responsabilidades por fase, recepción en movimiento, transición defensiva, decisión territorial, visor articulado, anclajes y cámara. Ver [continuación, evidencia y límites](docs/CONTINUIDAD-MOTOR-V3.md) y [fuentes](docs/SIMULACION-ESPACIAL.md#motor-colectivo-v3). La rama de publicación sigue siendo `corcho/playable-consolidation` del PR 24. Verificar el SHA que sirve Pages en la etiqueta urba-build.

## Repetición continua y controles de partido

La repetición recorre los dos tiempos completos. Entre destacados la cancha sigue en cámara rápida, con una pausa en el entretiempo. Las únicas opciones para saltar son el entretiempo y el final. Los nombres de las acciones aparecen como rótulos breves y la animación de try se activa después de la anotación. Los informes anteriores usan los eventos de su guardado y muestran sus trayectorias aproximadas. [Simulación y verificación](docs/SIMULACION-ESPACIAL.md).

## Selección de clubes e indumentaria — 2026-12-20

Las nuevas partidas eligen uno de los 14 clubes del fixture URBA 2027. Los guardados clásicos se siguen abriendo con Continuar partida. En Club se incluyó el esquema de la camiseta alternativa de Biei a partir de la foto aportada al proyecto. La foto original se conserva fuera del repositorio. Se mantiene el candidato en el [PR #27](https://github.com/faustobiancotto10/URBA-Manager/pull/27).

## Candidato de simulación espacial — 2026-12-20

Rama `corcho/simulacion-espacial`, basada en `84a590c`. Los nuevos partidos dirigidos tienen trayectorias del motor compartidas por la simulación y el visor. El reloj, el marcador y los clips se reconstruyen desde los insumos confirmados. El motor y la interfaz no cambian economía, juveniles, instalaciones ni datos del plantel. El candidato queda separado de la publicación de Pages. [Modelo, pruebas y límites](docs/SIMULACION-ESPACIAL.md).

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Motor y visor de Primera

La versión anterior incorporó `rugby-spatial-v2` para los partidos dirigidos. La decisión con pelota usa presión, apoyos, metros disponibles, territorio, marcador, tiempo, cansancio e instrucciones. El visor usa Canvas 2D con jugadores procedurales, uniformes del catálogo y controles de reproducción. Los informes anteriores siguen usando el motor fijado al jugar. [Pruebas, fuentes y continuación](docs/SIMULACION-ESPACIAL.md#motor-contextual-y-visor-2d).

## Versión jugable de gestión

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Demo en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/) y [publicaciones por Actions](https://github.com/faustobiancotto10/URBA-Manager/actions/workflows/deploy-pages.yml).

El Top 14 de 2027 es la única opción al crear una partida. Continuar partida conserva la compatibilidad con los guardados clásicos. Desde la raíz, `cd prototypes/a1`, `npm ci` y `node playable/server.mjs` con Node 22.16.0. El trabajo, las pruebas y los pendientes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).

Se verificó la primera fecha en Pages con Chromium: 14 escudos cargados, dos camisetas esquemáticas de San Cirano, 30 jugadores en la repetición, siete resultados guardados y reapertura en la fecha 2. La prueba nativa de carrera cubre IndexedDB y tiene un caso optativo para reabrir después de las 26 fechas. Corroborar CI y Pages para el SHA que esté en HEAD.

## Continuación de la demo

- Juveniles muestra M15, M16, M17 y M19 con plantel ficticio, tabla y resultados por equipo. M19 A conserva partido manual y promoción. Las demás divisiones actualizan resultados al cerrar una fecha de Primera. El rumbo de M15–M17 se guarda por camada y afecta las fechas futuras.
- Las partidas nuevas arrancan con valoraciones deducidas de posiciones URBA 2024–2026. Primera tiene tres temporadas para los 14 clubes del Top 14 2027. Juveniles tiene tres temporadas para 13 clubes. Atlético del Rosario conserva base juvenil provisional hasta incorporar datos comparables de URR.
- La caja de rugby se presenta en ARS. Staff muestra funciones simuladas y lleva a las áreas de trabajo. Instalaciones permite ejecutar las decisiones del predio y la escuela. Escudos de Regatas y San Cirano recortados sobre las imágenes oficiales.
- El centro de partido reproduce únicamente clips destacados con dos XV numerados. Cada jugador mantiene su trayectoria y su velocidad durante el clip. El marcador final, las estadísticas y los clips se leen del informe de partido confirmado. La pantalla reconstruye ángulos, apoyos y contacto a partir del registro.
- La prueba de interfaz cubre la carrera clásica y la primera fecha de Top 14. Comprueba continuidad de la animación, pausa, salto a otro clip, avance manual dentro de la jugada y ancho móvil. Antes de dar por publicado un cambio, cotejar el código de revisión de Pages con el resultado de Actions.

Los pendientes y las fuentes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).
