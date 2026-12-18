# INSTANT-01 — Clubhouse: robustez de temporada sintética

## Autoridad y alcance
Mandato [Corcho INSTANT-01](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7853363285), START [Juane](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7853589242). Main leído: `5135efda6f399f88ab7531babf08d13205c68736`. Base técnica exacta PR21: `26ba54196f91ef57881f3a2c279aa28817d8998e`. Rama: `experiment/instant-01-juane`, PR [#22](https://github.com/faustobiancotto10/URBA-Manager/pull/22) contra `design/p0-a1-playable-ui-juane`.

Sólo se alteran `prototypes/a1/playable/**`, este archivo nuevo y `.github/workflows/p0-a1-instant-01.yml`. No se toca motor, ciclo, API career, IndexedDB adapter, reglas oficiales, datos de clubes reales, gobierno ni main.

## Cambios verificables
- El ID de universo en UI usa exactamente la expresión del catálogo (1 a 32 caracteres, primer carácter alfanumérico); `maxlength=32`, con validación de operación además del control HTML.
- Fin de temporada al cierre del sexto domingo: pantalla final, sin `Semana 7`, sin nuevas acciones PLAY/CLOSE/TRAIN, historial completo y tabla 4/2/0 existente. Las fechas anteriores conservan su representación.
- La UI captura `{universeId, commandId, expectedRevision, type, payload}` sin campos inventados y guarda ese intento en `localStorage` **antes** de llamar a `game.execute`. Después de error ambiguo no habilita otra mutación; al reabrir, primero lee y verifica career y recupera la intención mínima, muestra la revisión pública y reintenta literalmente el comando original. `REPLAY` no crea nueva exposición. Limpia la intención sólo tras respuesta terminal conocida y una lectura verificada. Respuestas no reconocidas, almacenamiento inhabilitado e intento corrupto mantienen bloqueo sin sobrescribir datos. `localStorage` es independiente de la fuente deportiva IndexedDB.
- Una segunda pestaña que vea un intento no resuelto no lo reemplaza con uno nuevo. Esta guarda es cooperativa, **no** CAS atómico ni exclusión entre pestañas. El motor/adapter conserva su propia verificación transaccional.
- Servidor de test admite transformador optativo de recurso `app.mjs`. Sólo el harness inyecta error de red/respuesta tras `await game.execute(command)` y antes de que la UI reciba el resultado. Servidor real no pasa transformador.
- Chromium informa stderr de inicio y da 40s para publicación del puerto DevTools, sin desactivar tests; conserva pruebas escritorio/móvil y genera captura adicional `instant-season.png`.

## Reproducir
Desde `prototypes/a1` con Node 22.16.0 y Chromium nativo:
```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
node playable/browser-check.mjs
node persistence/browser-check.mjs
node integration/browser-check.mjs
node career/browser-check.mjs
node playable/server.mjs
```
La demo local queda en `http://127.0.0.1:4173/`. Para comparar la CI completa, ejecutar también desde raíz `node --test tests/coordination/*.test.mjs`, `node scripts/coord-v2-validate.mjs --strict-git` y `node scripts/coord-v2-project.mjs --strict-git`.

La prueba UI recorre crear/continuar, club, filtros de plantel, entrenamiento, XV automático, PLAY, tabla, CLOSE, recarga, corrupción, aborto de IDB con mismo ID, prueba móvil/teclado, error **post-commit** con replay tras recarga, bloqueo cooperativo en otra pestaña, y seis semanas con dos encuentros cada una, 12 resultados y cierre de temporada sin fecha fantasma. Examina resultados deportivos sólo por la proyección de la API `openCareer`, sin enviar score/pins/log/estado crudo.

## Evidencia CI y medición (no QA independiente)
- Primer run de código `b970a0d34a6d9846705cb17cc808af613229996b`, [GitHub Actions 50390427942](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50390427942), confirmó coordinación, Node/typecheck, ocho escenarios UI en Chromium (`PLAYABLE BROWSER PASS 8`) y `INSTANT_FULL_SEASON_MS 37836` (medido en runner, un caso). Este SHA **no** contiene la guarda cross-tab posterior ni la prueba extra del máximo ID.
- La CI vinculante para aceptación corresponde al **último HEAD**, visible en el PR y workflow `P0 A1 Instant-01 Clubhouse robustness`. No extrapolar verde de versiones anteriores; verificar la ejecución completa con todos los pasos SUCCESS, logs de temporada y capturas del run exacto.
- El workflow usa `contents: read`, verifica SHA de checkout y rutas autorizadas, ejecuta 28 pruebas coordinación + 132 Node + navegador heredado 25 + UI con ocho casos; los recuentos están condicionados al log final. Tiempo, memoria y contadores no publicados por runner no se inventan.

## Límites
Universo adulto 100% ficticio; cuatro clubes, 23 jugadores por plantel, calendario seis fechas y perfil 4/2/0 sin bonus, sin adoptar reglamento 2027. La intención en `localStorage` no autentica datos, ni garantiza bloqueo de pestañas simultáneas/otros dispositivos, ni sobrevive a borrado de almacenamiento. Checksum de carrera no autentica reescritura maliciosa resellada. No se certifican persistencia frente a cortes físicos, accesibilidad WCAG completa ni rendimiento prolongado fuera del caso medido. Una pérdida posterior al commit se simula en la capa UI mediante transformación explícita del harness, no como fallo real de conexión. No merge ni deploy.

## Aprendizaje
`DL-JUA-001` aplicado: separar proyección pública de estado real y medir un flujo completo en vez de contar pantallas; toda tabla y partido vienen de `openCareer`. PROPOSAL para Corcho: fijar la intención mínima externa antes de una mutación asíncrona y mantener el reintento por identidad/revisión originales si el recibo queda ambiguo; deduplicación real depende del backend/CAS, no de `localStorage`. Evidencia limitada a este prototipo y a CI; requiere revisión de Andy.
