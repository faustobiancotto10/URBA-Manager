# Plantillas no ejecutables

Sustituir todos los marcadores por datos reales. Corcho revisa contratos y los congela antes de sembrar el ensayo. Los registros usan schemaVersion 1.

- **CONFIG** incluye claimAuthorityRef y, para un ensayo, contractsRef. Usar dos refs distintas bajo refs/heads/pilot/r000-lipo-trial/ para cada ensayo.
- **TASK** incluye id, roleId, kind, baseSha, lineageBaseSha, inputShas[], dependencies[], slotIds[], qaRequired, acceptance[] y downstreamTaskId. Añadir objetivo, exclusiones, prioridad, evidencia requerida y destino. qaRequired gobierna el ensayo sintético. La revisión manual fuera del ensayo sigue siendo necesaria.
- **SLOT** incluye id, taskId, roleId, branchRef, claimRef, baseSha, ownedPaths[] e integrationTarget. branchRef es una rama de trabajo exclusiva de ese slot. claimRef es el identificador histórico único bajo refs/heads/coord-v2-claims/. La ocupación se guarda en la autoridad compartida.
- **INSTANCE** incluye id, roleId, label y replacementOf. githubLogin identifica la cuenta declarada para fixtures de QA. La prueba de identidad real proviene de GitHub.
- **CLAIM** incluye id claim:<slot>, slotId, taskId, roleId, instanceId, expectedParentSha y contractsSha.
- **HANDOFF** incluye id, taskId, candidateSha, supersedes, slotId, instanceId, claimSha, workRef, workHeadSha, evidence[], learningReview y risks. workRef coincide con branchRef. workHeadSha fija el head observado durante la entrega y debe contener candidateSha. evidence[] lista referencias al diff, pruebas o insumos revisados.
- **QA DE ENSAYO** incluye id, taskId, handoffId, candidateSha, verdict APPROVE/BLOCK, reviewer como ID de instancia de El Andy, evidence[], findings y synthetic: true. El fixture usa distintas cuentas declaradas para escritor y auditor. La revisión humana usa el enlace de una revisión nativa de GitHub y su commit_id comprobado de forma independiente, según TOOLING.md.
- **REASSIGN** incluye id reassign:<slot>:<padre>, slotId, taskId, roleId, fromInstanceId, toInstanceId, claimSha, priorClaimHeadSha, contractsSha, checkpointSha, workRef y workHeadSha.
- **RELEASE** incluye id release:<slot>:<padre>, slotId, taskId, roleId, fromInstanceId, claimSha, priorClaimHeadSha, contractsSha, handoffId y candidateSha. El evento y la eliminación del claim activo forman un único commit en la autoridad.

Conservar el historial de handoffs y QA de ensayo. VALIDATE comprueba linaje, dependencias, alcance y pertenencia a la rama. Los eventos fijan las generaciones para reconstrucción. Los contratos de tarea, slot e instancia no almacenan estado derivado.
