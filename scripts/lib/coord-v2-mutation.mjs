import {
  buildProjection, loadRemoteV2Model, requireEligibleClaim, validateLoadedModel,
} from './coord-v2-model.mjs';
import {
  authorityRefs, claimPath, claimRoundAllowed, ensureCommit, eventPath, git,
  isAncestor, makeLedgerCommit, refHead, SHA,
} from './coord-v2-git.mjs';

function checked(model) {
  const result = validateLoadedModel(model, { strictGit: true });
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  return result;
}

function liveReceipt(model, slotId) {
  return model.claimsEntries.find(({ value }) => value.slotId === slotId);
}

export function verifyWriter(model, slotId, instanceId, claimSha) {
  checked(model);
  if (!claimRoundAllowed(model.round, model.isTrial)) throw new Error('round is not authorized for writes');
  const receipt = liveReceipt(model, slotId);
  if (!SHA.test(claimSha) || receipt?.sourceHeadSha !== claimSha || receipt.value.instanceId !== instanceId) {
    throw new Error('writer no longer owns the current claim for slot ' + slotId);
  }
  return receipt;
}

export function mutateLedger(root, remote, kind, input) {
  const model = loadRemoteV2Model(root, remote);
  const validation = checked(model);
  const { slotId, instanceId, fromInstanceId, checkpointSha, claimSha } = input;
  const slot = validation.maps.slots.get(slotId);
  const instance = validation.maps.instances.get(instanceId);
  const { authorityRef } = authorityRefs(model.configDoc);
  const parent = model.remoteClaimAuthorityHead;
  if (!parent || !slot) throw new Error('missing authority head or unknown slot ' + slotId);

  const path = claimPath(slotId);
  const claim = {
    schemaVersion: 1,
    id: 'claim:' + slotId,
    slotId,
    taskId: slot.taskId,
    roleId: slot.roleId,
    instanceId,
    expectedParentSha: parent,
    contractsSha: model.contractsHead,
  };
  const changes = [[path, claim]];
  let workHead = null;

  if (kind === 'claim') {
    requireEligibleClaim(model, validation, slot, instance);
  } else {
    const old = liveReceipt(model, slotId);
    if (!old || old.value.instanceId !== (kind === 'release' ? instanceId : fromInstanceId)) {
      throw new Error('current claim does not belong to the specified instance');
    }
    const event = {
      schemaVersion: 1,
      id: kind + ':' + slotId + ':' + parent,
      slotId,
      taskId: slot.taskId,
      roleId: slot.roleId,
      fromInstanceId: old.value.instanceId,
      claimSha: old.sourceHeadSha,
      priorClaimHeadSha: parent,
      contractsSha: model.contractsHead,
    };
    if (kind === 'reassign') {
      workHead = refHead(root, remote, slot.branchRef);
      ensureCommit(root, remote, workHead);
      ensureCommit(root, remote, checkpointSha);
      Object.assign(event, { toInstanceId: instanceId, checkpointSha, workRef: slot.branchRef, workHeadSha: workHead });
    } else {
      verifyWriter(model, slotId, instanceId, claimSha);
      const handoff = validation.currentHandoffs.get(slot.taskId);
      if (validation.stateFor(slot.taskId) !== 'VERIFIED' || !handoff) {
        throw new Error('release requires a VERIFIED delivery by the current owner');
      }
      Object.assign(event, { handoffId: handoff.id, candidateSha: handoff.candidateSha });
      changes[0][1] = null;
    }
    changes.push([eventPath(slotId, kind, parent), event]);
  }

  const candidate = makeLedgerCommit(root, parent, changes, 'coord-v2: ' + kind + ' ' + slotId);
  const before = loadRemoteV2Model(root, remote, { candidateHead: candidate });
  checked(before);
  if (before.contractsHead !== model.contractsHead || refHead(root, remote, authorityRef) !== parent ||
      (workHead && refHead(root, remote, slot.branchRef) !== workHead)) {
    throw new Error('remote refs advanced before push; reread state before retrying');
  }

  let pushError = null;
  try {
    git(root, ['push', '--', remote, candidate + ':' + authorityRef]);
  } catch (error) {
    pushError = error;
  }
  const after = loadRemoteV2Model(root, remote);
  const verified = checked(after);
  if (!after.remoteClaimAuthorityHead || !isAncestor(root, candidate, after.remoteClaimAuthorityHead)) {
    throw new Error('authority mutation unconfirmed; reread before retrying' + (pushError ? ': ' + pushError.message : ''));
  }
  if (kind === 'release') {
    if (liveReceipt(after, slotId) || after.closedTasks.get(slot.taskId)?.claimSha !== claimSha) {
      throw new Error('release unconfirmed after push; reread authority');
    }
  } else {
    verifyWriter(after, slotId, instanceId, candidate);
  }
  return {
    result: kind.toUpperCase() + '_WON',
    slotId,
    instanceId,
    expectedParent: parent,
    candidate,
    claimAuthorityRef: authorityRef,
    ...(workHead ? { fromInstanceId, checkpointSha, workRef: slot.branchRef, workHeadSha: workHead } : {}),
    globalProjection: buildProjection(after, verified),
  };
}

export function cliArg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1] ?? null;
}

export function runLedgerMutation(kind, input, usage) {
  try {
    if (Object.values(input).some((value) => !value || value.startsWith('--'))) throw new Error('usage: ' + usage);
    const result = mutateLedger(process.cwd(), cliArg('--remote') ?? 'origin', kind, input);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
