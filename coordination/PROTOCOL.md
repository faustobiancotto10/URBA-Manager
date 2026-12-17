# Protocolo V2 — Chat-first

## Gobierno y estados
Corcho abre rondas autorizadas con objetivo, exclusiones, base SHA, contratos, DAG, prioridad, criterios de aceptación, autorizaciones y gates. AUTO_CHAIN habilita solo dependencias VERIFIED/ARCHIVED de una ronda ACTIVE. No es scheduler. Corcho solo cierra ROUND_COMPLETE tras auditoría y release autorizado o entrega no pública. No hay nuevas rondas automáticas. CURRENT_ROUND describe mandato; V2 deriva estado de tareas y ocupación. No crear STATUS/LOCKS editables paralelos. Estado derivado: WAITING_DEPENDENCY, READY, CLAIMED, HANDOFF_READY, VERIFIED, BLOCKED; ARCHIVED es ciclo de vida a documentar, no un campo libre.

## Entidades
ROLE misión durable; TASK resultado verificable; SLOT carril/rama/paths/base; INSTANCE sesión temporal, identificador único registrado; CLAIM ocupación exclusiva. Tareas y slots no guardan estado mutable. Un slot tiene un ocupante; una instancia solo un slot; roles coinciden; propiedad activa no solapa. Squads: múltiples instancias de mismo rol con slots distintos y rutas disjuntas. La identidad no otorga acceso de escritura.

## Reserva y trabajo
Una sola autoridad refs/heads/coord-v2-claims/authority. Corcho/Lipo congela contratos e instancias en main antes de habilitar una ronda y sincroniza snapshot de contratos al checkout de autoridad; no mezclar mutaciones de contratos con claims. Cada claim lee head exacto A, todos los contratos, ledger y evidencias, valida elegibilidad READY, rol, ocupación y paths, crea candidato hijo de A, actualiza sin force, verifica remote head y claim. Un rechazo o red ambigua obliga a releer; no reintentar ciegamente. No ejecutar si no se confirmó. Revalidar claim antes de cada escritura/handoff; revisar diff real contra ownedPaths. El núcleo importado solo cubre parte de estas reglas: no asumir enforcement. No utilizar script de claim en tarea verificada o bloqueada. No borrar claims sin procedimiento revisado; piloto de una tarea por slot, cierre y liberación formal pendientes. Cambios de ledger únicamente por autoridad, no copias en main.

## Handoff y QA
Checkpoint = commit recuperable, pruebas realizadas, pendientes y riesgos. Handoff = ID, taskId, candidateSha, supersedes, slotId, instanceId, claimSha, evidencia, consumidor, riesgos y revisión de aprendizaje. QA El Andy revisa versión exacta, contrato, independencia, diff, pruebas y fuentes; APPROVE o BLOCK con taskId, handoffId, candidateSha, auditor y evidencia. BLOCK impide dependientes; corrección genera nuevo SHA y supersedes. Un veredicto anterior no aprueba una nueva versión. No aceptar QA sin identidad independiente y prueba real. Validar dependencias aunque el renderer muestre VERIFIED. Javi integra revisiones exactas mediante PR, sin force push ni merge de heads móviles; conflicto semántico vuelve al dueño y QA. Solo humanos autorizan publicación y cambio de visibilidad. El cierre conserva historial.

## Comunicación y recuperación
Foro: GitHub Issues con prefijo [QUESTION], [REQUEST], [PROPOSAL], [BUG], [BLOCKER], [REVIEW] o [DECISION_REQUEST]; incluir remitente, destinatario, tarea, contrato, SHA, evidencia, impacto y decisión. Issue no es autoridad de estado/claim. Reemplazo: registrar replacementOf, comprobar checkpoint ancestro de rama y evento atómico en autoridad, revalidar; trabajador anterior debe detenerse. No reasignar por tiempo transcurrido. Sin fencing real no garantizar revocación de escritor previo.

## Aprendizaje y evidencia
Memoria normativa: reglas y decisiones revisadas; operacional: contratos, claims, SHA, QA; durable por rol: lecciones verificadas. Cada handoff declara UPDATED/PROPOSAL/NO_CHANGE, sin duplicar estados temporales. Los agentes no cambian su misión. Corcho consolida lecciones transversales. No falsificar CI ni métricas.
