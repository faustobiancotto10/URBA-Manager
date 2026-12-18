# Durable role learnings — El Andy

## DL-AND-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: No equiparar login declarado con identidad autenticada, linaje con pertenencia a rama, ni control cooperativo con protección del servidor. Verificar QA exacta y evidencia independiente.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798064639)
- Límite: Hallazgos de auditoría; no implica aprobación del candidato nuevo.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.

## DL-AND-002 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO; criterio de auditoría, no nuevo permiso ni QA.
- Aplicación: Toda aprobación queda limitada a alcance, candidato exacto y condiciones. Una aprobación de piloto o diseño no habilita código, producto, concurrencia ni merge por sí sola. Comprobar gates separados.
- Evidencia: [PR #3](https://github.com/faustobiancotto10/URBA-Manager/pull/3#pullrequestreview-6386846824), [PR #5](https://github.com/faustobiancotto10/URBA-Manager/pull/5#pullrequestreview-6387354908).
- Límite: revisiones documentales/manuales, no prueba de producción.
- Revisión: Corcho, lote R000-2.

## DL-AND-003 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO; criterio de auditoría, no QA.
- Aplicación: En integración, comparar blobs contra ambos padres y cambios semánticos, más CI exacto. En contratos, cotejar arquitectura con versiones, eventos, errores, idempotencia y reglas no soportadas antes de habilitar consumidores.
- Evidencia: [PR #4](https://github.com/faustobiancotto10/URBA-Manager/pull/4#pullrequestreview-6387024456), [PR #5 v0.1](https://github.com/faustobiancotto10/URBA-Manager/pull/5#pullrequestreview-6387219040).
- Límite: comparación estática y revisión; no certifica ejecución ni fuentes externas.
- Revisión: Corcho, lote R000-2.

## DL-AND-004 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO; criterio de pruebas pendiente de validación del adaptador real.
- Aplicación: Además de reintentos y fallos, probar dos comandos distintos que compiten por la misma revisión: exactamente uno confirma, el otro rechaza sin efectos; ensayo de dos pestañas cuando exista almacenamiento real. No confundir CAS síncrono en memoria con aislamiento y durabilidad reales.
- Evidencia: [PR #5 v0.2](https://github.com/faustobiancotto10/URBA-Manager/pull/5#pullrequestreview-6387354908), [prototipo PR #6](https://github.com/faustobiancotto10/URBA-Manager/blob/b9bf0ec726480edfba21ad44745e1c1fdf98c0a3/prototypes/a1/runtime.test.mjs).
- Límite: el prototipo ejecuta una carrera de lecturas obsoletas en memoria, no dos procesos, ni fallo de disco, ni persistencia del navegador. No se certifica atomicidad real.
- Revisión: Corcho, lote R000-2.
