# P0 A1 — Clubhouse, interfaz jugable experimental
Mandato 7850497195, base exacta PR20 97dc149549a8d950008b65c32e4075d7d9563148. DL-JUA-001: separar estado verdadero, read model y presentación. No se modifican módulos heredados.

## Ejecutar localmente
Desde prototypes/a1, Node 22.16.0:
```sh
npm ci --ignore-scripts --no-audit --no-fund
node playable/server.mjs
```
Abrir http://127.0.0.1:4173/ en Chromium. Crear ID local nuevo y elegir club. La UI conserva el último ID y club preferido en localStorage; la verdad deportiva permanece en IndexedDB a través de openCareer. El guardado es por operación confirmada. Para recuperar, abrir el mismo origen y seleccionar Continuar.

## Flujo y límites
Inicio, Plantel (filtro, atributos, condición y disponibilidad), Entrenamiento (martes/jueves futuros, 1–100 min, focos válidos), Partidos (XV/banco sugeridos automáticamente; disputar individualmente ambos partidos de fecha; cierre explícito si quedan pendientes), Tabla 4/2/0 e Historial. La fecha de trabajo deriva del reloj relativo y cierre de semana; no hay adopción de reglamento URBA 2027 ni bonus, fichajes, táctica editable, crónica ni estadísticas no expuestas. Identificadores en lugar de nombres inventados. Los cuatro clubes y jugadores adultos son sintéticos. No se envía score, estado, pins ni reducer; no se muestra potencial. El resultado se muestra desde el read model por equipo.

Los comandos guardan ID, revisión y payload originales en memoria mientras su resultado sea ambiguo, y bloquean nuevas mutaciones hasta resolverlo por reintento; se advierte antes de recargar/cerrar la pestaña mientras existe un intento pendiente; si se fuerza el cierre, se pierde ese intento en memoria (el guardado confirmado permanece). Tras respuesta se relee; si falla, se bloquean mutaciones hasta Actualizar. Una partida inexistente se distingue de error de verificación; crear no reemplaza una existente. Los borradores de entrenamiento no se conservan al cambiar de pantalla. Se evita el segundo motor en frontend. La preferencia de club no modifica la competición. No se promete compatibilidad entre orígenes, backup, exportación, rendimiento de una temporada en navegador ni autenticación de datos.

## Verificación reproducible
```sh
npm run check
node persistence/browser-check.mjs
node integration/browser-check.mjs
node career/browser-check.mjs
node playable/browser-check.mjs
```
El último usa Chromium nativo vía CDP, abre la interfaz servida localmente e interactúa con controles para comprobar creación, filtro, entrenamiento, stale entre pestañas, XV, resultados y tabla, cierre/recarga, semana 2, aislamiento, teclado y ancho móvil. Se retiró la captura de pantalla del test: Chromium quedó colgado dos veces en Page.captureScreenshot hasta agotar los 90 segundos después de completar la temporada; las capturas no validaban el comportamiento del juego. CI empaqueta fuentes ejecutables sin node_modules ni capturas generadas. Las suites heredadas cubren pérdida de respuesta, aborto y corrupción a nivel motor. El nuevo escenario UI intercepta un put nativo de IndexedDB para abortar la transacción y verifica mismo ID en el reintento, cierre explícito sin resultado y carga corrupta sin sobrescritura. El fallo de respuesta posterior a commit no se induce desde la UI, aunque el motor lo prueba. El primer CI (SHA 8c3230f8ce33876fc84082231f124c51e2b4ee84, run 50368130259, job 155387600908) ejecutó 132/132 Node y 5/5 escenarios UI con éxito; falló solo al borrar el perfil Chromium (ENOTEMPTY). Creó dos capturas reales, artifact 17259411909. Se corrigió el cierre mediante Browser.close y rm con reintentos, y se añadió cobertura. Consultar CI del nuevo SHA antes de afirmar ejecución de la corrección. No es QA independiente.

Aprendizaje: NO_CHANGE provisional; separación motor/UI aplicada mediante API pública y ausencia de cálculos de resultado. Revisión posterior independiente.
