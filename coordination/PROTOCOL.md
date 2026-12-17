# Protocolo V2 — Chat-first

## Gobierno y estados
Corcho abre rondas autorizadas con objetivo, exclusiones, base SHA, contratos, DAG, prioridad, criterios de aceptación, autorizaciones y gates. AUTO_CHAIN habilita solo dependencias VERIFIED/ARCHIVED de una ronda ACTIVE. No es scheduler. Corcho solo cierra ROUND_COMPLETE tras auditoría y release autorizado o entrega no pública. No hay nuevas rondas automáticas. CURRENT_ROUND describe mandato; V2 deriva estado de tareas y ocupación. No crear STATUS/LOCKS editables paralelos. Estado derivado: WAITING_DEPENDENCY, READY, CLAIMED, HANDOFF_READY, VERIFIED, BLOCKED; ARCHIVED es ciclo de vida a documentar, no un campo libre.

## Entidades
ROLE misión durable; TASK resultado verificable; SLOT carril/rama/paths/base; INSTANCE sesión temporal, identificador único registrado; CLAIM ocupación exclusiva. Tareas y slots no guardan estado mutable. Un slot tiene un ocupante; una instancia solo un slot; roles coinciden; propiedad activa no solapa. Squads: múltiples instancias de mismo rol con slots distintos y rutas disjuntas. La identidad no otorga acceso de escritura.

## Reserva y trabajo
Cada ensayo tiene una autoridad única y una ref canónica para contratos y evidencias. Las mutaciones por CLI se limitan al piloto R000 aislado. Cada slot declara una rama de trabajo exclusiva, distinta de refs de gobierno y ledger. Cada claim lee heads exactos, valida elegibilidad y alcance, crea un hijo del head de autoridad, actualiza sin force y verifica el titular y la generación del claim después del push. Ante un resultado incierto, releer. El control del titular es cooperativo. Para la operación manual, seguir TOOLING.md y usar un encargo secuencial bajo mandato humano.

## Ciclo de la ronda y recuperación de contratos

1. Corcho propone objetivo, alcance, DAG, roles, slots, ramas, instancias y reemplazos. Crear una semilla de ensayo que fija CURRENT_ROUND, config, identidades, tareas, slots e instancias, con ledger de claims y eventos vacío. Sembrar desde ese SHA la ref de contratos y la ref de autoridad en un prefijo de ensayo nuevo. Publicar mandatos manuales y pasar validación estricta antes de las operaciones del ensayo.
2. Durante el ensayo, los contratos congelados permanecen fijos. Añadir handoffs y recibos sintéticos por fast-forward en la ref de contratos. Cada mutación de la autoridad conserva el contractsSha exacto. Ante reemplazo prerregistrado, confirmar checkpoint en la rama asignada y registrar el evento atómico. Si el reemplazo no estaba registrado, o cambian contratos o ronda, detener las admisiones de ese ensayo y escalar a Corcho. Conservar head, checkpoint y evidencias; proponer un ensayo nuevo con otra semilla y nuevas refs. Cualquier recuperación de trabajo parte del checkpoint revisado por humanos. Mantener el ledger anterior con su historial e iniciar el nuevo sin copiar claims ni aprobaciones.
3. Al cerrar un ensayo, completar las liberaciones elegibles, registrar las tareas que quedaron bloqueadas o suspendidas y guardar los heads finales de autoridad, contratos y trabajo, checkpoints, PR, CI y evidencias. Conservar refs y commits verificables. Un nuevo ensayo se siembra de forma independiente. La habilitación de rondas de producto y una transición automática a ARCHIVED requieren diseño y acuerdo humano.

## Handoff y QA
Un checkpoint fija el commit recuperable, las pruebas realizadas y los pendientes. El handoff fija también claim, instancia, diff de alcance, rama asignada y head observado que contiene el candidato. Validar la evidencia antes de actualizar la ref de contratos. El nuevo candidato se enlaza con supersedes; un veredicto anterior sigue asociado a su SHA original.

VERIFIED por el CLI solo aplica a fixtures en refs sintéticas, con QA marcada synthetic cuando la tarea la requiera. En modo manual, El Andy revisa desde su cuenta GitHub y Corcho o Javi comprueba autor autenticado, revisión vigente, SHA, pruebas y alcance. El registro JSON sigue siendo una declaración. Javi integra por PR el SHA exacto tras verificación y autorización humana, con el procedimiento de TOOLING.md. Solo los humanos autorizan publicación y cambio de visibilidad.

## Comunicación y recuperación
Foro: GitHub Issues con prefijo [QUESTION], [REQUEST], [PROPOSAL], [BUG], [BLOCKER], [REVIEW] o [DECISION_REQUEST]; incluir remitente, destinatario, tarea, contrato, SHA, evidencia, impacto y decisión. Issue no es autoridad de estado/claim. Reemplazo: registrar replacementOf, comprobar checkpoint ancestro de rama y evento atómico en autoridad, revalidar; trabajador anterior debe detenerse. No reasignar por tiempo transcurrido. Sin fencing real no garantizar revocación de escritor previo.

## Aprendizaje y evidencia
Memoria normativa: reglas y decisiones revisadas; operacional: contratos, claims, SHA, QA; durable por rol: lecciones verificadas. Cada handoff declara UPDATED/PROPOSAL/NO_CHANGE, sin duplicar estados temporales. Los agentes no cambian su misión. Corcho consolida lecciones transversales. No falsificar CI ni métricas.
