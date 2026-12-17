# Plantillas no ejecutables
Sustituir todos los marcadores por datos reales; Corcho registra los JSON en V2 mediante PR. Esquema 1.

TASK: id, roleId, kind, baseSha, lineageBaseSha, inputShas[], dependencies[], slotIds[], qaRequired, acceptance[], downstreamTaskId. Añadir objetivo, exclusiones, prioridad, evidencia requerida y destino.
SLOT: id, taskId, roleId, branchRef, claimRef histórico único bajo refs/heads/coord-v2-claims/, baseSha, ownedPaths[], integrationTarget.
INSTANCE: id único, roleId, label, replacementOf null o ID anterior.
CLAIM: id claim:<slot>, slotId, taskId, roleId, instanceId, expectedParentSha; solo ledger remoto.
HANDOFF: id, taskId, candidateSha, supersedes, slotId, instanceId, claimSha, evidence, learningReview, risks.
QA: id, taskId, handoffId, candidateSha, verdict APPROVE/BLOCK, reviewer, evidence, findings.
REASSIGN: id, slotId, taskId, roleId, fromInstanceId, toInstanceId, priorClaimHeadSha, checkpointSha, workRef, workHeadSha.
Todos schemaVersion:1. No state mutable en task/slot/instance; no SHA ficticios ni QA propio. Verificar contratos con el modelo y reglas de PROTOCOL.
