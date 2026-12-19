# Estado actual — 2026-12-19

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Versión jugable
La consolidación está en `corcho/playable-consolidation`, propuesta en PR #24 contra PR23. Importa `prototypes/a1/**` del árbol PR22 `ad1431a291ccfdd5b19f33be895391ba571cd5f2`, sin reintroducir `coordination/`, ledger ni workflows históricos. Incluye opción LAN explícita, manteniendo localhost por defecto.

La CI de origen pasó en run [50391804226](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50391804226). La consolidación final pasó en el SHA exacto `e2daec3348bab2a337b66bb2d5c159cebbaab672`, run [50525528539](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50525528539): Node/typecheck, prueba LAN, UI Chromium (8/8, temporada de 6 fechas en 53 s), IndexedDB (11/11), integración fixture y carrera (9/9). La captura visual se quitó del test: Chromium la dejó colgada repetidamente por más de 90 s después de que el juego y la temporada ya habían pasado. La captura no era necesaria para comprobar las funciones y bloqueaba la CI.

Artefacto de fuentes ejecutables: [Descargar desde Actions](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50525528539/artifacts/17324843298), 138 KB, válido hasta el 19 de marzo de 2027. Descargar y extraer una vez; los archivos del proyecto quedan en la raíz extraída. Con Node 22.16.0, abrir esa carpeta en una terminal y ejecutar `npm ci --ignore-scripts --no-audit --no-fund`, luego `node playable/server.mjs`. Abrir `http://127.0.0.1:4173/`. Para iPhone en el mismo Wi-Fi, iniciar con `URBA_HOST=0.0.0.0` y abrir `http://IP-DE-TU-PC:4173/`.

## Límites
El universo es ficticio (4 clubes, 6 fechas, 12 partidos, puntuación 4/2/0). Persistencia y recuperación son locales y cooperativas. La revisión de PR22 fue técnica y compartió login con el escritor; no equivale a QA independiente autenticada. No hay autorización para merge, publicación pública ni adopción como simulador real.

## Próximo
Conseguir una prueba de juego humana y anotar fricciones concretas. Después, elegir el siguiente incremento jugable pequeño. Mantener reglas oficiales y datos reales fuera del fixture sintético hasta validarlos por una fuente autorizada.