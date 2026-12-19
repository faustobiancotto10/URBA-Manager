# Estado actual — 2026-12-19

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Versión jugable de gestión

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Demo en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/) y [publicaciones por Actions](https://github.com/faustobiancotto10/URBA-Manager/actions/workflows/deploy-pages.yml).

El Top 14 de 2027 es el modo principal. La demo conserva el modo clásico y sus guardados. Desde la raíz, `cd prototypes/a1`, `npm ci` y `node playable/server.mjs` con Node 22.16.0. El trabajo, las pruebas y los pendientes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).

Se verificó la primera fecha en Pages con Chromium: 14 escudos cargados, dos camisetas esquemáticas de San Cirano, 30 jugadores en la repetición, siete resultados guardados y reapertura en la fecha 2. La prueba nativa de carrera cubre IndexedDB y tiene un caso optativo para reabrir después de las 26 fechas. Corroborar CI y Pages para el SHA que esté en HEAD.
