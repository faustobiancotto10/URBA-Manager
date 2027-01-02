# A1 preparación deportiva aislada — R000 / Chispa

Mandato [Corcho 7818653336](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7818653336), START 7818799508. Base exacta experimental PR8 `121d125954b84afe009a846c9a94f1aab25a4866`. Main observado `6868e41c6ab82fd88d2263bac0a9543706d45768`. Contrato propuesto PR5 `c1ea4a9f91de54ff40ffa6a8af7c45048b7c2861`, secciones 3–4. Estado: PREPARACIÓN, no A1 completo, no T02 completo, no contrato adoptado, no motor. Login observado francodiazgp-cmd. QA y gate autenticado A2 siguen pendientes.

## Resultado y decisiones del prototipo
- Dos funciones adicionales y aisladas, sin modificar runtime.mjs: validateSportSelection(input,pins) reconstruye titulares, banco y plan; validateSportLog(input,pins,scope,events) valida el log y deriva score y exposición en minutos.
- Pins explícitos de fixture/ventana/equipos, snapshotRevisions por jugador y selectionRevisions por equipo. Son mapas experimentales de revisiones, NO hash criptográfico ni autenticación de snapshot. No equiparar revisiones. 46 adultos ficticios, XV único por posición, 8 suplentes por equipo, elegibilidad de primera línea, sin repetición de posiciones en lista de un suplente (distintos suplentes pueden cubrir misma posición). Factibilidad nominal por restricciones temporales y duración máxima; no garantiza oportunidades de balón muerto. Revalidación por intervalos al recorrer eventos; no reingreso ni cambios no previstos. Si no alcanza el tiempo disponible, INTERRUPTED con score null; exposición parcial diagnóstica, no confirmable.
- Payload exacto y versionado, actores activos, secuencia, causas anteriores, posesión/territorio y cadena reloj. Try requiere LIVE, posesión y carry causal previo del mismo jugador en línea de gol atacante x=0/10000 (sin modelar in-goal). Dirección invierte al descanso. Conversión por intento único y kicker activo; éxito exige SCORE ligado y mismo actor, fallo no suma. Cierre al primer balón muerto tras 40 min, resolviendo intento pendiente; cierre y terminal mismo reloj. Guard de eventos/reloj/instantáneos. Exposición asignada al XV vigente antes de cada intervalo; no se computa tiempo de descanso entre períodos.
- Decisiones NO canónicas para revisión de Corcho: enums mínimos RESTART KICKOFF/SCORE_RESTART/DEAD_BALL_RESTART; reinicio tras try por rival, ambos kickoffs alternados, posesión inmediata del equipo etiquetado (no recepción física); STOPPAGE DEAD_BALL; CARRY RETAINED con targetId null; TURNOVER razón token ASCII y actor del equipo recuperador; DEAD implica posesión null, solo LIVE/DEAD. Se exige resolver conversiones antes de sustitución, y cambios vencidos antes del reinicio; no modela cambio entre períodos antes de kickoff (un plan a 0 del segundo período puede ser rechazado; definir frontera y evento específico con Corcho). No se valida que metersDelta corresponda a distancia física ni el rango cinemático de carries; no hay modelo de contacto ni causas reglamentarias exhaustivas de dead-ball restart. Estos límites restringen el valor del golden: legal dentro de transiciones sintéticas implementadas, no rugby real ni realismo calibrado.
- Errores estructurales lanzan excepción; guard, insuficiencia de minutos o log incompleto producen INTERRUPTED. Un resultado interrumpido no confirma tabla, carga ni historial. API de producción, hash, eventoId derivado, persistencia y atomicidad se dejan a contratos/otros encargos. No confiar en logs no validados o usar este módulo como frontera de seguridad JSON: su dominio presupone objetos JSON ordinarios; no valida manifest, hash, táctica, atributos completos, ni propiedad física de cada posición en todos los eventos.
- Fuera del subconjunto: PASS, KICK, TACKLE, RUCK, SCRUM, LINEOUT, INFRINGEMENT, PENALTY_DECISION, SUBSTITUTION_SKIPPED, PENALTY_GOAL, DROP_GOAL, CONTESTED, tarjetas, lesiones, maul, reinicios reglados completos, fatiga/cargas CONTACT/RUNNING/MENTAL, reglas oficiales 2027. Se rechazan discriminantes no implementados. No generar ni certificar casos T02/T03 completos. No engine estocástico, simulación/estadísticas reales ni calibración; el golden es un log manual, no partido generado.

## Pruebas locales reproducibles (17/12/2026)
Node v22.16.0, npm 10.9.2, tsc 5.8.3 (instalados localmente).
```sh
cd prototypes/a1
npm run check
# tsc -p tsconfig.json
# node --experimental-strip-types --test *.test.mjs
# exit=0; tests=69; pass=69; fail=0; cancelled=0; skipped=0; todo=0
node --experimental-strip-types --test sport-validation.test.mjs
# exit=0; 27/27 pass
```
42 casos heredados y 27 nuevos ejecutados realmente. Typecheck strict del tsconfig heredado (solo contracts.ts y deterministic.ts; no afirma typecheck TS de archivos .mjs nuevos). Golden: 7–5, 80 min por titular sin recambio, home-1 70s, home-16 4730s, 1200 jugador-minutos por equipo, banco no utilizado cero; dos tries, una conversión acertada, otra fallida, turnover, sustitución y cierre. Adversariales: ghost, scorer rival, payload desconocido, tipo excluido, try muerto/mediocampo/extremo erróneo tras descanso, duplicados titular/banco, snapshot faltante/revisión equivocada, sustitución inelegible/reingreso (plan y actor retirado), cambio vivo, kicker distinto, causa ausente, posesión implícita, reinicio rival incorrecto, límite nominal/real, plan nominal factible con recambio tardío, log incompleto, overtime y cierre ilegal vivo.

## Evidencia exacta
No hubo checkout remoto: DNS github.com falló. Copia local de los nueve archivos de ejecución por lectura de conector y comprobación Git blob SHA-1 mediante git hash-object; versiones coinciden con base PR8. npm ci no ejecutado en esta sesión; se usó tsc instalado con versión fijada. CI base PR8 50137226183 es evidencia previa de Lipo, no CI de este candidato. Workflow heredado solo dispara push de design/p0-a2-lipo, no se modifica. Los dos blobs nuevos probados se crearon y cotejaron por SHA exacto antes de escribir rama.
| archivo | blob SHA |
|---|---|
| runtime.mjs | f5f911eabb6bb02dbd7d2cb16d27ba3397d9ae4a |
| contracts.ts | 9e96888e122e90b1038c52a3c13e7c3401e5e977 |
| deterministic.ts | 6f47fc73c6ed8e70f95a3430c01db234229540f5 |
| runtime.test.mjs | 6416e9ccfff63761861a3f6ad1f185a6e320857d |
| contracts.test.mjs | aa694618eec909870b302f23a26dfa42cd8fe1dd |
| deterministic.test.mjs | 47f47c25e727797b535c03aabb2a43de2a50f070 |
| a2-regressions.test.mjs | 3c2be00d1637108f6c980c275e4efabb4458ffff |
| package.json | 5b717b69c25e84ecfae4085481f79e32c6e4ce89 |
| tsconfig.json | cd9f1e28f1cbdfdaee682b18a17d255bafd1b7fa |
| sport-validation.mjs | 9f30a07a1cbfa5f80ccb4540a0746a44d87958e5 |
| sport-validation.test.mjs | 26340111cecaf51f1778d6d9f931d7e50267b270 |

## Aprendizaje PROPOSAL
DL-CHI-001 aplicado: puntos y exposición derivados de eventos válidos, no relato/score independiente; probar invariantes y rechazos antes de calibración. Propuesta adicional: no confundir factibilidad nominal de un plan con factibilidad efectiva en balón muerto; validar ambos y mantener interrupción sin resultado cuando la ventana real supera el límite. Tests de recambio tardío y límites sostienen el aprendizaje solo en el modelo sintético. Corcho decide consolidación.
