# Estado actual — 2026-12-19

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Versión jugable de gestión

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Demo en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/) y [publicaciones por Actions](https://github.com/faustobiancotto10/URBA-Manager/actions/workflows/deploy-pages.yml).

El Top 14 de 2027 es el modo principal. La demo conserva el modo clásico y sus guardados. Desde la raíz, `cd prototypes/a1`, `npm ci` y `node playable/server.mjs` con Node 22.16.0. El trabajo, las pruebas y los pendientes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).

Se verificó la primera fecha en Pages con Chromium: 14 escudos cargados, dos camisetas esquemáticas de San Cirano, 30 jugadores en la repetición, siete resultados guardados y reapertura en la fecha 2. La prueba nativa de carrera cubre IndexedDB y tiene un caso optativo para reabrir después de las 26 fechas. Corroborar CI y Pages para el SHA que esté en HEAD.

## Continuación de la demo

- Juveniles muestra M15, M16, M17 y M19 con plantel ficticio, tabla y resultados por equipo. M19 A conserva partido manual y promoción. Las demás divisiones actualizan resultados al cerrar una fecha de Primera. El rumbo de M15–M17 se guarda por camada y afecta las fechas futuras.
- Las partidas nuevas arrancan con valoraciones deducidas de posiciones URBA 2024–2026. Primera tiene tres temporadas para los 14 clubes del Top 14 2027. Juveniles tiene tres temporadas para 13 clubes. Atlético del Rosario conserva base juvenil provisional hasta incorporar datos comparables de URR.
- La caja de rugby se presenta en ARS. Staff muestra funciones simuladas y lleva a las áreas de trabajo. Instalaciones permite ejecutar las decisiones del predio y la escuela. Escudos de Regatas y San Cirano recortados sobre las imágenes oficiales.
- La repetición conserva 30 jugadores, interpola los movimientos y ofrece destacados vinculados con los eventos confirmados. El perfil `rugby-phases-v3` permite escapadas tras pases abiertos o en contacto. Los perfiles previos se mantienen para reproducir sus guardados.
- El ensayo de Chromium de Top 14 verificó la primera fecha, destacado, ingresos M15, rumbo guardado, promoción M19 y reapertura. El futuro operador debe comprobar el SHA público y el resultado de Actions antes de informar que se publicó.

Los pendientes y las fuentes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).
