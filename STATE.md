# Estado actual — 2026-12-19

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Versión jugable de gestión

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Demo en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/) y [publicaciones por Actions](https://github.com/faustobiancotto10/URBA-Manager/actions/workflows/deploy-pages.yml).

El Top 14 de 2027 es el modo principal. La demo conserva el modo clásico y sus guardados. Desde la raíz, `cd prototypes/a1`, `npm ci` y `node playable/server.mjs` con Node 22.16.0. El trabajo, las pruebas y los pendientes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).

Se verificó la primera fecha en Pages con Chromium: 14 escudos cargados, dos camisetas esquemáticas de San Cirano, 30 jugadores en la repetición, siete resultados guardados y reapertura en la fecha 2. La prueba nativa de carrera cubre IndexedDB y tiene un caso optativo para reabrir después de las 26 fechas. Corroborar CI y Pages para el SHA que esté en HEAD.

## Candidato Juveniles y jugadas de partido

Rama `corcho/juveniles-partidos`, basada en `35567ce` del PR #24. Juveniles permite jugar la fecha M19 contra el mismo rival del calendario superior, orientar la práctica semanal y promocionar jugadores ficticios de al menos 18 años tras dos partidos. El ascenso ocupa un lugar de Primera del mismo puesto y los egresados son elegibles para el XV.

Los nuevos partidos dirigidos usan el perfil `rugby-phases-v2`. Incluye cajones desde el ruck, disputas aéreas, pases en el contacto, tackles dominantes y la consigna de penales antes del partido. Las partidas anteriores conservan su registro y las repeticiones originales. Los partidos M19 y de rivales del Top 14 se registran como resultados resumidos. Las probabilidades y el fixture espejo M19 son supuestos de simulación.

En 36 partidos sintéticos con consigna automática, el nuevo perfil promedió 58,2 puntos, 8,4 tries, 10,1 cajones, 17,1 pases en el contacto y 23,5 tackles dominantes por partido. El perfil anterior promedió 75,9 puntos en las mismas combinaciones de fixtures y semillas. La muestra orienta el ajuste y no establece realismo validado.

Pruebas de referencia: `npm run check` desde `prototypes/a1` y `node playable/browser-check.mjs` con Chromium. La prueba del Top 14 juega dos fechas M19, promueve un jugador, reabre el guardado y confirma que entra en el selector del XV.

## Gestión formativa y economía

Rama `corcho/club-formativo`, basada en la demo publicada `435a626`. La repetición recorre los minutos 1 a 80. Las acciones importantes se presentan en orden y se conservan los saltos al entretiempo y al final. El registro completo sigue siendo la fuente del marcador y de las estadísticas.

M15, M16, M17 y M19 tienen sus propios planteles ficticios, entrenamientos y resultados. Se usa el calendario de Primera como base para los partidos juveniles de la simulación. M19 conserva la promoción a Primera desde los 18 años y tras dos partidos. En M15 se incorpora un jugador por mes, con nivel influido por la escuela y la reputación del club.

Finanzas usa créditos del juego. La escuela, el patrocinio local, las jornadas comunitarias y las mejoras del predio cambian la caja, la reputación o los cargos e ingresos mensuales. La economía se inicia al usarla o al cerrar una fecha con la interfaz actual. Las decisiones y la contabilidad son reproducibles al reabrir la carrera.

Se contrastaron los esquemas de camisetas con las fichas de clubes y sus fuentes. Se corrigieron detalles de Regatas, San Luis, Newman, San Cirano y Atlético del Rosario. La alternativa de CUBA sigue rotulada como histórica. La memoria del BACRC documenta la titular azul con león rojo. La alternativa 2027 sigue pendiente.
