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

Los comandos guardan ID, revisión y payload originales en memoria mientras su resultado sea ambiguo, y bloquean nuevas mutaciones hasta resolverlo por reintento; recargar/cerrar la pestaña pierde ese intento pendiente en memoria (el guardado confirmado permanece). Tras respuesta se relee; si falla, se bloquean mutaciones hasta Actualizar. Una partida inexistente se distingue de error de verificación; crear no reemplaza una existente. Los borradores de entrenamiento no se conservan al cambiar de pantalla. Se evita el segundo motor en frontend. La preferencia de club no modifica la competición. No se promete compatibilidad entre orígenes, backup, exportación, rendimiento de una temporada en navegador ni autenticación de datos.

## Verificación reproducible
```sh
npm run check
node persistence/browser-check.mjs
node integration/browser-check.mjs
node career/browser-check.mjs
node playable/browser-check.mjs
```
El último usa Chromium nativo vía CDP, abre la interfaz servida localmente, interactúa con controles y comprueba creación, filtro, entrenamiento, stale entre pestañas, XV, resultados y tabla, cierre/recarga, semana 2, aislamiento, teclado y ancho móvil. Registra tiempos de operaciones y capturas desktop.png/mobile.png en playable/screenshots; CI sube el artefacto si existe. Los fallos de pérdida de respuesta/aborto/corrupción a nivel motor se cubren en las suites heredadas; la UI todavía necesita escenarios adversariales específicos adicionales. Sin resultados de ejecución hasta consultar CI del SHA exacto. No es QA independiente.

Aprendizaje: NO_CHANGE provisional; separación motor/UI aplicada mediante API pública y ausencia de cálculos de resultado. Revisión posterior independiente.
