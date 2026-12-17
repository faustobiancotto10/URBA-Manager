import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import {
  authorityRefs, claimRoundAllowed, ensureCommit, git, isAncestor, readRecord,
  RECORD_ID, recordPaths, reconstructLedger, refHead, SHA, TRIAL_PREFIX, workRefError,
} from './coord-v2-git.mjs';

export const TASK_STATES = [
  'WAITING_DEPENDENCY',
  'READY',
  'CLAIMED',
  'HANDOFF_READY',
  'VERIFIED',
  'ARCHIVED',
  'BLOCKED',
];

export const INSTANCE_STATES = ['UNASSIGNED', 'ACTIVE', 'RELEASED'];

const TASK_TRANSITIONS = new Map([
  ['WAITING_DEPENDENCY', new Set(['READY', 'BLOCKED'])],
  ['READY', new Set(['CLAIMED', 'BLOCKED'])],
  ['CLAIMED', new Set(['HANDOFF_READY', 'BLOCKED'])],
  ['HANDOFF_READY', new Set(['VERIFIED', 'BLOCKED'])],
  ['VERIFIED', new Set(['ARCHIVED'])],
  ['ARCHIVED', new Set()],
  ['BLOCKED', new Set(['READY'])],
]);

function json(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function jsonFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => ({ path: join(dir, name), value: json(join(dir, name)) }));
}

function byId(entries, label, errors) {
  const map = new Map();
  for (const entry of entries) {
    const id = entry.value?.id;
    if (!id || typeof id !== 'string') {
      errors.push(`${label} missing id: ${entry.path}`);
      continue;
    }
    if (map.has(id)) errors.push(`duplicate ${label} id ${id}`);
    else map.set(id, entry.value);
  }
  return map;
}

function sha(value) {
  return typeof value === 'string' && /^[0-9a-f]{40}$/i.test(value);
}

function normalizeOwnedPath(value) {
  return String(value ?? '').replace(/\/\*\*$/, '').replace(/\/$/, '');
}

function ownedPathsOverlap(a, b) {
  const left = normalizeOwnedPath(a);
  const right = normalizeOwnedPath(b);
  if (!left || !right) return false;
  return left === right || left.startsWith(right + '/') || right.startsWith(left + '/');
}

function parseLegacyRound(content) {
  const state = content.match(/^Status:\s*([A-Z_]+)/m)?.[1] ?? null;
  const roundId = content.match(/^Round:\s*([^\n]+)$/m)?.[1]?.trim() ?? null;
  return {
    roundId,
    roundState: state,
    source: 'coordination/CURRENT_ROUND.md',
    mode: 'read-only-compatibility',
  };
}

function currentHandoffForTask(taskId, handoffs, errors) {
  const taskHandoffs = [...handoffs.values()].filter((h) => h.taskId === taskId);
  if (!taskHandoffs.length) return null;

  const superseded = new Set(taskHandoffs.map((h) => h.supersedes).filter(Boolean));
  const leaves = taskHandoffs.filter((h) => !superseded.has(h.id));
  if (leaves.length !== 1) {
    errors.push(`task ${taskId} must have exactly one current handoff leaf, found ${leaves.length}`);
    return null;
  }
  return leaves[0];
}

function qaForHandoff(handoff, qaReceipts, errors) {
  if (!handoff) return null;
  const matches = [...qaReceipts.values()].filter((q) => q.handoffId === handoff.id);
  if (matches.length > 1) {
    errors.push(`handoff ${handoff.id} has multiple authoritative QA receipts`);
    return null;
  }
  const qa = matches[0] ?? null;
  if (!qa) return null;
  if (qa.taskId !== handoff.taskId || qa.candidateSha !== handoff.candidateSha) {
    return null;
  }
  return qa;
}

export function loadV2Model(root = '.', options = {}) {
  return {
    root,
    configDoc: json(join(root, 'coordination/v2/config.json')),
    rolesDoc: json(join(root, 'coordination/v2/roles.json')),
    round: parseLegacyRound(readFileSync(join(root, 'coordination/CURRENT_ROUND.md'), 'utf8')),
    tasksEntries: jsonFiles(join(root, 'coordination/v2/tasks')),
    slotsEntries: jsonFiles(join(root, 'coordination/v2/slots')),
    instancesEntries: jsonFiles(join(root, 'coordination/v2/instances')),
    claimsEntries: options.claimsEntries ?? jsonFiles(join(root, 'coordination/v2/claims')),
    handoffsEntries: jsonFiles(join(root, 'coordination/v2/handoffs')),
    qaEntries: jsonFiles(join(root, 'coordination/v2/qa')),
    transitionsEntries: jsonFiles(join(root, 'coordination/v2/transitions')),
    releasesEntries: jsonFiles(join(root, 'coordination/v2/releases')),
    remoteErrors: options.remoteErrors ?? [],
    remoteClaimHeads: options.remoteClaimHeads ?? {},
    remoteClaimAuthorityHead: options.remoteClaimAuthorityHead ?? null,
  };
}

export function withResolvedRemoteClaims(model, resolveClaimAuthority) {
  const authorityRef = model.configDoc?.claimAuthorityRef;
  const remoteErrors = [];
  if (!String(authorityRef ?? '').startsWith('refs/heads/coord-v2-claims/') && !String(authorityRef ?? '').startsWith(TRIAL_PREFIX)) {
    return {
      ...model,
      claimsEntries: [],
      remoteErrors: [`invalid claim authority ref ${authorityRef}`],
      remoteClaimHeads: {},
      remoteClaimAuthorityHead: null,
    };
  }

  const resolved = resolveClaimAuthority(authorityRef);
  if (resolved?.error) remoteErrors.push(resolved.error);
  const remoteClaimAuthorityHead = resolved?.headSha ?? null;
  const claimsEntries = Array.isArray(resolved?.claims) ? resolved.claims : [];
  const remoteClaimHeads = {};
  if (remoteClaimAuthorityHead) {
    for (const entry of model.slotsEntries) remoteClaimHeads[entry.value.id] = remoteClaimAuthorityHead;
  }

  return {
    ...model,
    claimsEntries,
    remoteErrors,
    remoteClaimHeads,
    remoteClaimAuthorityHead,
  };
}

function loadGitSnapshot(root, head) {
  const prefix = 'coordination/v2/';
  const entries = (directory) => recordPaths(root, head, prefix + directory)
    .map((path) => ({ path, value: readRecord(root, head, path) }));
  return {
    root,
    configDoc: readRecord(root, head, prefix + 'config.json'),
    rolesDoc: readRecord(root, head, prefix + 'roles.json'),
    round: parseLegacyRound(git(root, ['show', head + ':coordination/CURRENT_ROUND.md'])),
    tasksEntries: entries('tasks'),
    slotsEntries: entries('slots'),
    instancesEntries: entries('instances'),
    claimsEntries: entries('claims'),
    handoffsEntries: entries('handoffs'),
    qaEntries: entries('qa'),
    transitionsEntries: entries('transitions'),
    releasesEntries: entries('releases'),
  };
}

export function requireEligibleClaim(model, validation, slot, instance) {
  const { isTrial } = authorityRefs(model.configDoc);
  if (!claimRoundAllowed(model.round, isTrial)) throw new Error('round is not authorized for claims');
  if (!slot || !instance || !RECORD_ID.test(slot.id) || slot.roleId !== instance.roleId) {
    throw new Error('slot and instance must exist and match roles');
  }
  if (validation.stateFor(slot.taskId) !== 'READY') throw new Error('task ' + slot.taskId + ' is not READY');
  if (validation.claimBySlot.has(slot.id) || validation.claimByInstance.has(instance.id) ||
      model.retiredInstances?.has(instance.id) || instance.replacementOf) {
    throw new Error('slot or instance is unavailable for a fresh claim');
  }
}

export function validateLedgerStep(root, step) {
  const { snapshot, active, claimHistory, retiredInstances, closedTasks, claim, old,
    event, slotId, parent, kind, contractsSha } = step;
  const model = { ...snapshot, claimsEntries: active, claimHistory, retiredInstances, closedTasks };
  const result = validateLoadedModel(model, { strictGit: true });
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  const { isTrial } = authorityRefs(snapshot.configDoc);
  if (!claimRoundAllowed(snapshot.round, isTrial)) throw new Error('round is not authorized for ledger mutations');
  const slot = result.maps.slots.get(slotId);
  const instance = result.maps.instances.get(claim?.instanceId);
  if (!slot) throw new Error('unknown slot ' + slotId);
  if (claim && (claim.schemaVersion !== 1 || claim.id !== 'claim:' + slotId || claim.slotId !== slotId ||
      claim.taskId !== slot.taskId || claim.roleId !== slot.roleId || instance?.roleId !== slot.roleId ||
      claim.expectedParentSha !== parent || claim.contractsSha !== contractsSha)) {
    throw new Error('invalid claim record for slot ' + slotId);
  }

  if (!old) {
    requireEligibleClaim(model, result, slot, instance);
  } else {
    if (event.schemaVersion !== 1 || event.id !== kind + ':' + slotId + ':' + parent ||
        event.slotId !== slotId || event.taskId !== slot.taskId || event.roleId !== slot.roleId ||
        event.fromInstanceId !== old.value.instanceId || event.priorClaimHeadSha !== parent ||
        event.claimSha !== old.sourceHeadSha) {
      throw new Error('invalid ' + kind + ' event for slot ' + slotId);
    }
    const state = result.stateFor(slot.taskId);
    if (kind === 'release') {
      const handoff = result.currentHandoffs.get(slot.taskId);
      if (state !== 'VERIFIED' || handoff?.claimSha !== old.sourceHeadSha ||
          handoff.id !== event.handoffId || handoff.candidateSha !== event.candidateSha) {
        throw new Error('release requires a VERIFIED delivery by the current owner');
      }
    } else if (state === 'VERIFIED' || result.claimByInstance.has(instance.id) ||
        retiredInstances.has(instance.id) || instance.replacementOf !== old.value.instanceId ||
        event.toInstanceId !== instance.id || event.workRef !== slot.branchRef ||
        !SHA.test(event.checkpointSha) || !SHA.test(event.workHeadSha) ||
        !isAncestor(root, slot.baseSha, event.checkpointSha) ||
        !isAncestor(root, event.checkpointSha, event.workHeadSha) ||
        !isAncestor(root, event.workHeadSha, snapshot.workHeads.get(slot.branchRef))) {
      throw new Error('reassignment requires an eligible replacement and a checkpoint on its work ref');
    }
  }
  if (claim) {
    const next = validateLoadedModel({
      ...model,
      claimsEntries: active.filter((entry) => entry.value.slotId !== slotId)
        .concat({ path: 'pending claim', value: claim }),
    }, { strictGit: true });
    if (next.errors.length) throw new Error(next.errors.join('\n'));
  }
}

export function loadRemoteV2Model(root = '.', remote = 'origin', options = {}) {
  const local = loadV2Model(root);
  const override = options.resolveClaimAuthority ?? options.resolveClaimRef;
  if (override) return withResolvedRemoteClaims(local, override);
  try {
    const refs = authorityRefs(local.configDoc);
    const { authorityRef, contractsRef, isTrial } = refs;
    const publishedContracts = refHead(root, remote, contractsRef);
    const contractsHead = options.contractsCandidate ?? publishedContracts;
    const authorityHead = options.candidateHead ?? refHead(root, remote, authorityRef);
    ensureCommit(root, remote, contractsHead);
    ensureCommit(root, remote, authorityHead);
    if (options.contractsCandidate &&
        git(root, ['show', '-s', '--format=%P', contractsHead]).trim() !== publishedContracts) {
      throw new Error('candidate contracts must have the current canonical head as their only parent');
    }
    const snapshots = new Map();
    const workHeads = new Map();
    function observeWorkRef(ref) {
      const refError = workRefError(root, ref, refs);
      if (refError) throw new Error(refError + ': ' + ref);
      if (!workHeads.has(ref)) {
        const workHead = refHead(root, remote, ref);
        ensureCommit(root, remote, workHead);
        workHeads.set(ref, workHead);
      }
    }
    function readSnapshot(head) {
      if (!snapshots.has(head)) {
        const snapshot = loadGitSnapshot(root, head);
        if (!isDeepStrictEqual(snapshot.configDoc, local.configDoc) || snapshot.claimsEntries.length) {
          throw new Error('checkout config differs from canonical contracts or contracts contain claims');
        }
        for (const { value: task } of snapshot.tasksEntries) {
          for (const commit of [task.baseSha, task.lineageBaseSha, ...(task.inputShas ?? [])].filter(Boolean)) {
            ensureCommit(root, remote, commit);
          }
        }
        for (const { value } of snapshot.handoffsEntries) {
          ensureCommit(root, remote, value.candidateSha);
          ensureCommit(root, remote, value.workHeadSha);
          const slot = snapshot.slotsEntries.find(({ value: slot }) => slot.id === value.slotId)?.value;
          if (slot) observeWorkRef(slot.branchRef);
        }
        snapshots.set(head, { ...snapshot, workHeads, isTrial });
      }
      return snapshots.get(head);
    }
    const canonical = readSnapshot(contractsHead);
    const ledger = reconstructLedger(root, authorityHead, contractsHead, readSnapshot,
      (step) => {
        if (step.kind === 'reassign' && step.event) {
          ensureCommit(root, remote, step.event.workHeadSha);
          const slot = step.snapshot.slotsEntries.find(({ value }) => value.id === step.slotId)?.value;
          if (slot) observeWorkRef(slot.branchRef);
        }
        validateLedgerStep(root, step);
      });
    return {
      ...canonical,
      ...ledger,
      isTrial,
      contractsRef,
      contractsHead,
      remoteClaimAuthorityHead: authorityHead,
    };
  } catch (error) {
    return { ...local, claimsEntries: [], remoteErrors: [error.message] };
  }
}

export function cloneModel(model) {
  return structuredClone(model);
}

export function validateTaskTransition(from, to, receipt = {}) {
  if (!TASK_STATES.includes(from)) return `invalid task transition source ${from}`;
  if (!TASK_STATES.includes(to)) return `invalid task transition target ${to}`;
  if (!TASK_TRANSITIONS.get(from)?.has(to)) return `invalid task transition ${from} -> ${to}`;
  if (from === 'BLOCKED' && to === 'READY' && !receipt.repairRef) {
    return 'BLOCKED -> READY requires repairRef';
  }
  return null;
}

function verifyGitObject(root, commit, errors, warnings, strictGit, label) {
  if (!sha(commit)) {
    errors.push(`${label} is not a 40-char SHA: ${commit}`);
    return false;
  }
  try {
    if (git(root, ['cat-file', '-t', commit]).trim() !== 'commit') throw new Error('not a commit');
    return true;
  } catch {
    const message = `${label} commit is unavailable in current checkout: ${commit}`;
    if (strictGit) errors.push(message);
    else warnings.push(message);
    return false;
  }
}

function verifyAncestor(root, base, head, errors, warnings, strictGit, label) {
  if (!verifyGitObject(root, base, errors, warnings, strictGit, label + ' base')) return false;
  if (!verifyGitObject(root, head, errors, warnings, strictGit, label + ' head')) return false;
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', base, head], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    errors.push(`${label} wrong lineage: ${head} is not descendant of ${base}`);
    return false;
  }
}

export function validateLoadedModel(model, options = {}) {
  const root = options.root ?? model.root ?? '.';
  const strictGit = Boolean(options.strictGit);
  const errors = [];
  const warnings = [];

  const roleEntries = (model.rolesDoc?.roles ?? []).map((value, index) => ({
    path: `coordination/v2/roles.json#${index}`,
    value,
  }));
  const roles = byId(roleEntries, 'role', errors);
  const tasks = byId(model.tasksEntries, 'task', errors);
  const slots = byId(model.slotsEntries, 'slot', errors);
  const instances = byId(model.instancesEntries, 'instance', errors);
  const claims = byId(model.claimsEntries, 'claim', errors);
  const handoffs = byId(model.handoffsEntries, 'handoff', errors);
  const qaReceipts = byId(model.qaEntries, 'qa', errors);
  const releases = byId(model.releasesEntries, 'release', errors);
  const claimAuthorityRef = model.configDoc?.claimAuthorityRef;
  let refs;
  try {
    refs = authorityRefs(model.configDoc);
  } catch (error) {
    errors.push(error.message);
  }
  const syntheticQA = model.isTrial === true && refs?.isTrial && claimRoundAllowed(model.round, true);

  for (const remoteError of model.remoteErrors ?? []) errors.push(remoteError);
  if (!syntheticQA && qaReceipts.size) {
    warnings.push('recorded QA is advisory; check an authenticated GitHub review before proceeding manually');
  }
  if (!model.workHeads && handoffs.size) {
    warnings.push('assigned work refs require remote validation');
  }

  for (const role of roles.values()) {
    if (!role.identityPath || !existsSync(join(root, role.identityPath))) {
      errors.push(`role ${role.id} identityPath missing: ${role.identityPath}`);
    }
  }

  for (const task of tasks.values()) {
    if ('state' in task) errors.push(`task ${task.id} stores mutable state; state must be derived`);
    if (!roles.has(task.roleId)) errors.push(`task ${task.id} references unknown role ${task.roleId}`);
    if (!Array.isArray(task.slotIds) || !task.slotIds.length) errors.push(`task ${task.id} has no slots`);
    if (!Array.isArray(task.dependencies)) errors.push(`task ${task.id} dependencies must be an array`);
    if (!Array.isArray(task.inputShas)) errors.push(`task ${task.id} inputShas must be an array`);
    if (typeof task.qaRequired !== 'boolean') errors.push('task ' + task.id + ' must declare qaRequired');
    verifyGitObject(root, task.baseSha, errors, warnings, strictGit, `task ${task.id} baseSha`);
    if (task.lineageBaseSha) verifyGitObject(root, task.lineageBaseSha, errors, warnings, strictGit, `task ${task.id} lineageBaseSha`);
    const inputLineageBase = task.lineageBaseSha ?? task.baseSha;
    for (const inputSha of task.inputShas ?? []) {
      if (!sha(inputSha)) {
        errors.push(`task ${task.id} inputSha is not a 40-char SHA: ${inputSha}`);
        continue;
      }
      verifyAncestor(root, inputLineageBase, inputSha, errors, warnings, strictGit, `task ${task.id} inputSha ${inputSha}`);
    }
    for (const dep of task.dependencies ?? []) {
      const depId = typeof dep === 'string' ? dep : dep.taskId;
      if (!tasks.has(depId)) errors.push(`task ${task.id} references unknown dependency ${depId}`);
      if (depId === task.id) errors.push(`task ${task.id} depends on itself`);
    }
    for (const slotId of task.slotIds ?? []) {
      if (!slots.has(slotId)) errors.push(`task ${task.id} references unknown slot ${slotId}`);
    }
  }

  const claimRefOwners = new Map();
  const branchRefOwners = new Map();
  for (const slot of slots.values()) {
    if ('state' in slot || 'instanceId' in slot) errors.push(`slot ${slot.id} stores derived occupancy/state`);
    const task = tasks.get(slot.taskId);
    if (!task) errors.push(`slot ${slot.id} references unknown task ${slot.taskId}`);
    if (!roles.has(slot.roleId)) errors.push(`slot ${slot.id} references unknown role ${slot.roleId}`);
    if (task && task.roleId !== slot.roleId) errors.push(`slot ${slot.id} role does not match task ${slot.taskId}`);
    if (task && !task.slotIds?.includes(slot.id)) errors.push('slot ' + slot.id + ' is not registered on its task');
    if (Array.isArray(slot.ownedPaths) && slot.ownedPaths.some((path) =>
      typeof path !== 'string' || normalizeOwnedPath(path).split('/').some((part) =>
        !part || part === '.' || part === '..' || /[\\*?\[\]\u0000-\u001f]/.test(part)))) {
      errors.push('slot ' + slot.id + ' contains an invalid owned path');
    }
    if (!Array.isArray(slot.ownedPaths) || !slot.ownedPaths.length) errors.push(`slot ${slot.id} has no ownedPaths`);
    if (!String(slot.claimRef ?? '').startsWith('refs/heads/coord-v2-claims/')) errors.push(`slot ${slot.id} has invalid claimRef`);
    if (claimRefOwners.has(slot.claimRef)) errors.push(`claimRef ${slot.claimRef} is shared by slots ${claimRefOwners.get(slot.claimRef)} and ${slot.id}`);
    else claimRefOwners.set(slot.claimRef, slot.id);
    if (refs) {
      const refError = workRefError(root, slot.branchRef, refs);
      if (refError) errors.push('slot ' + slot.id + ' has ' + refError + ': ' + slot.branchRef);
      if (branchRefOwners.has(slot.branchRef)) {
        errors.push('shared branchRef ' + slot.branchRef + ' for slots ' + branchRefOwners.get(slot.branchRef) + ' and ' + slot.id);
      } else {
        branchRefOwners.set(slot.branchRef, slot.id);
      }
    }
    if (task && slot.baseSha !== task.baseSha) errors.push(`slot ${slot.id} baseSha differs from task ${task.id}`);
  }

  for (const instance of instances.values()) {
    if ('state' in instance || 'slotId' in instance) errors.push(`instance ${instance.id} stores derived assignment/state`);
    if (!roles.has(instance.roleId)) errors.push(`instance ${instance.id} references unknown role ${instance.roleId}`);
  }

  const claimBySlot = new Map();
  const claimByInstance = new Map();
  const claimByTask = new Map();
  const claimHistory = new Map(model.claimHistory ?? []);
  for (const claimEntry of model.claimsEntries) {
    const claim = claimEntry.value;
    const slot = slots.get(claim.slotId);
    const task = tasks.get(claim.taskId);
    const instance = instances.get(claim.instanceId);
    if (!slot) errors.push(`claim ${claim.id} references unknown slot ${claim.slotId}`);
    if (!task) errors.push(`claim ${claim.id} references unknown task ${claim.taskId}`);
    if (!roles.has(claim.roleId)) errors.push(`claim ${claim.id} references unknown role ${claim.roleId}`);
    if (!instance) errors.push(`claim ${claim.id} references unknown instance ${claim.instanceId}`);
    if (claimBySlot.has(claim.slotId)) errors.push(`slot ${claim.slotId} has duplicate active claim owner`);
    else claimBySlot.set(claim.slotId, claim);
    if (claimByInstance.has(claim.instanceId)) errors.push(`instance ${claim.instanceId} occupies multiple slots`);
    else claimByInstance.set(claim.instanceId, claim);
    if (claimByTask.has(claim.taskId)) errors.push('task ' + claim.taskId + ' has multiple active claims');
    else claimByTask.set(claim.taskId, claim);
    if (claimEntry.sourceHeadSha && !claimHistory.has(claimEntry.sourceHeadSha)) {
      claimHistory.set(claimEntry.sourceHeadSha, { claim, closed: null });
    }
    if (slot && slot.taskId !== claim.taskId) errors.push(`claim ${claim.id} task does not match slot`);
    if (slot && slot.roleId !== claim.roleId) errors.push(`claim ${claim.id} role does not match slot`);
    if (task && task.roleId !== claim.roleId) errors.push(`claim ${claim.id} role does not match task`);
    if (instance && instance.roleId !== claim.roleId) errors.push(`claim ${claim.id} instance role does not match claim role`);
    if (!sha(claim.expectedParentSha)) errors.push(`claim ${claim.id} expectedParentSha is invalid`);
    if (claimEntry.sourceRef && claimEntry.sourceRef !== claimAuthorityRef) {
      errors.push(`claim ${claim.id} is stored on non-authority ref ${claimEntry.sourceRef}`);
    }
    if (claimEntry.sourceParentSha && claim.expectedParentSha !== claimEntry.sourceParentSha) {
      errors.push(`claim ${claim.id} expectedParentSha does not match actual ref parent`);
    }
  }

  const adjacency = new Map();
  for (const task of tasks.values()) adjacency.set(task.id, (task.dependencies ?? []).map((d) => typeof d === 'string' ? d : d.taskId));
  const visiting = new Set();
  const visited = new Set();
  function dfs(id) {
    if (visiting.has(id)) {
      errors.push(`dependency cycle detected at ${id}`);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of adjacency.get(id) ?? []) if (tasks.has(dep)) dfs(dep);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of tasks.keys()) dfs(id);

  const validHandoffs = new Map();
  const validQA = new Map();
  const evidence = (value) => Array.isArray(value) && value.length > 0 &&
    value.every((item) => typeof item === 'string' && item.trim().length > 0);

  for (const handoff of handoffs.values()) {
    const before = errors.length;
    const task = tasks.get(handoff.taskId);
    const slot = slots.get(handoff.slotId);
    const instance = instances.get(handoff.instanceId);
    const receipt = claimHistory.get(handoff.claimSha);
    const label = 'handoff ' + handoff.id;
    if (!task) errors.push(label + ' references unknown task ' + handoff.taskId);
    if (!slot || slot.taskId !== handoff.taskId || slot.roleId !== instance?.roleId) {
      errors.push(label + ' does not match its registered slot and instance');
    }
    if (!receipt || receipt.claim.slotId !== handoff.slotId || receipt.claim.taskId !== handoff.taskId ||
        receipt.claim.instanceId !== handoff.instanceId) {
      errors.push(label + ' requires the exact owning claim');
    } else if (receipt.closed && !isDeepStrictEqual(receipt.handoffsAtClose.get(handoff.id), handoff)) {
      errors.push(label + ' was not recorded before claim replacement or release');
    }
    if (!evidence(handoff.evidence)) errors.push(label + ' lacks evidence');
    if (handoff.supersedes) {
      const prior = handoffs.get(handoff.supersedes);
      if (!prior || prior.taskId !== handoff.taskId || prior.candidateSha === handoff.candidateSha) {
        errors.push(label + ' must supersede a different candidate of the same task');
      }
    }
    if (task && slot) {
      if (handoff.workRef !== slot.branchRef) errors.push(label + ' workRef must match the assigned branch');
      if (verifyGitObject(root, handoff.workHeadSha, errors, warnings, true, label + ' workHeadSha')) {
        if (!SHA.test(handoff.candidateSha) || !isAncestor(root, handoff.candidateSha, handoff.workHeadSha)) {
          errors.push(label + ' candidate ' + handoff.candidateSha + ' is not contained in recorded work head');
        }
        if (model.workHeads && !isAncestor(root, handoff.workHeadSha, model.workHeads.get(slot.branchRef))) {
          errors.push(label + ' recorded work head is not contained in assigned remote branch ' + slot.branchRef);
        }
      }
      const inLineage = verifyAncestor(root, slot.baseSha, handoff.candidateSha, errors, warnings, true, label);
      if (task.lineageBaseSha && task.lineageBaseSha !== slot.baseSha) {
        verifyAncestor(root, task.lineageBaseSha, handoff.candidateSha, errors, warnings, true, label);
      }
      if (inLineage && Array.isArray(slot.ownedPaths)) {
        const paths = git(root, ['diff', '--no-renames', '--name-only', '-z',
          slot.baseSha, handoff.candidateSha, '--']).split('\0').filter(Boolean);
        if (!paths.length) errors.push(label + ' candidate has no changes');
        for (const path of paths) {
          if (!slot.ownedPaths.some((owned) => {
            const scope = normalizeOwnedPath(owned);
            return path === scope || path.startsWith(scope + '/');
          })) errors.push(label + ' changes path outside ownedPaths: ' + path);
        }
      }
    }
    if (errors.length === before) validHandoffs.set(handoff.id, handoff);
  }

  for (const qa of qaReceipts.values()) {
    const before = errors.length;
    const handoff = validHandoffs.get(qa.handoffId);
    const auditor = instances.get(qa.reviewer);
    const writer = instances.get(handoff?.instanceId);
    if (!handoff) errors.push('qa ' + qa.id + ' references an invalid or unknown handoff');
    if (!['APPROVE', 'BLOCK'].includes(qa.verdict)) errors.push('qa ' + qa.id + ' has invalid verdict');
    if (handoff && (qa.taskId !== handoff.taskId || qa.candidateSha !== handoff.candidateSha)) {
      errors.push('qa ' + qa.id + ' must reference the exact handoff task and candidate SHA');
    }
    if (auditor?.roleId !== 'el-andy' || auditor.id === writer?.id ||
        !RECORD_ID.test(auditor.githubLogin ?? '') || !RECORD_ID.test(writer?.githubLogin ?? '') ||
        auditor.githubLogin.toLowerCase() === writer.githubLogin.toLowerCase()) {
      errors.push('qa ' + qa.id + ' requires a registered independent auditor and distinct GitHub accounts');
    }
    if (!evidence(qa.evidence)) errors.push('qa ' + qa.id + ' lacks evidence');
    if (syntheticQA && qa.synthetic !== true) errors.push('qa ' + qa.id + ' must be marked synthetic');
    if (errors.length === before) validQA.set(qa.id, qa);
  }

  const currentHandoffs = new Map();
  for (const task of tasks.values()) {
    const leaf = currentHandoffForTask(task.id, handoffs, errors);
    if (!leaf) continue;
    const seen = new Set();
    let current = leaf;
    while (current && validHandoffs.has(current.id) && !seen.has(current.id)) {
      seen.add(current.id);
      current = handoffs.get(current.supersedes);
    }
    const chainCount = [...handoffs.values()].filter((handoff) => handoff.taskId === task.id).length;
    if (current || seen.size !== chainCount) {
      errors.push('task ' + task.id + ' has an invalid, cyclic or disconnected handoff chain');
    } else {
      currentHandoffs.set(task.id, leaf);
    }
  }

  const stateMemo = new Map();
  const deriving = new Set();
  function stateFor(taskId) {
    if (stateMemo.has(taskId)) return stateMemo.get(taskId);
    if (deriving.has(taskId)) return 'BLOCKED';
    deriving.add(taskId);
    const task = tasks.get(taskId);
    if (!task) return 'BLOCKED';

    const depStates = (task.dependencies ?? []).map((d) => stateFor(typeof d === 'string' ? d : d.taskId));
    const dependenciesSatisfied = depStates.every((state) => state === 'VERIFIED' || state === 'ARCHIVED');
    const currentHandoff = currentHandoffs.get(taskId);
    const recordedQA = qaForHandoff(currentHandoff, qaReceipts, errors);
    const qa = syntheticQA ? validQA.get(recordedQA?.id) : null;
    const hasInvalidDelivery = (syntheticQA && recordedQA && !qa) ||
      (!currentHandoff && [...handoffs.values()].some((handoff) => handoff.taskId === taskId));

    let state;
    if (!dependenciesSatisfied) {
      state = 'WAITING_DEPENDENCY';
      if (currentHandoff) errors.push('handoff ' + currentHandoff.id + ' has unsatisfied dependencies');
    } else if (hasInvalidDelivery || qa?.verdict === 'BLOCK') state = 'BLOCKED';
    else if (currentHandoff && syntheticQA && (qa?.verdict === 'APPROVE' || task.qaRequired === false)) state = 'VERIFIED';
    else if (currentHandoff) state = 'HANDOFF_READY';
    else if (claimByTask.has(taskId)) state = 'CLAIMED';
    else state = 'READY';

    deriving.delete(taskId);
    stateMemo.set(taskId, state);
    return state;
  }

  for (const taskId of tasks.keys()) stateFor(taskId);

  for (const claim of claims.values()) {
    const task = tasks.get(claim.taskId);
    if (!task) continue;
    for (const dep of task.dependencies ?? []) {
      const depId = typeof dep === 'string' ? dep : dep.taskId;
      const depState = stateFor(depId);
      if (!['VERIFIED', 'ARCHIVED'].includes(depState)) {
        errors.push(`claim ${claim.id} occupies task ${task.id} with unsatisfied dependency ${depId} (${depState})`);
      }
    }
  }

  const activeClaims = [...claims.values()];
  for (let i = 0; i < activeClaims.length; i += 1) {
    const a = slots.get(activeClaims[i].slotId);
    if (!a) continue;
    for (let j = i + 1; j < activeClaims.length; j += 1) {
      const b = slots.get(activeClaims[j].slotId);
      if (!b) continue;
      for (const left of a.ownedPaths ?? []) {
        for (const right of b.ownedPaths ?? []) {
          if (ownedPathsOverlap(left, right)) errors.push(`active slot ownedPaths overlap: ${a.id} <-> ${b.id} (${left} / ${right})`);
        }
      }
    }
  }

  for (const entry of model.transitionsEntries) {
    const t = entry.value;
    if (!tasks.has(t.taskId)) errors.push(`transition ${t.id ?? entry.path} references unknown task ${t.taskId}`);
    const transitionError = validateTaskTransition(t.from, t.to, t);
    if (transitionError) errors.push(`transition ${t.id ?? entry.path}: ${transitionError}`);
  }

  for (const [taskId, close] of model.closedTasks ?? []) {
    const handoff = currentHandoffs.get(taskId);
    if (stateFor(taskId) !== 'VERIFIED' || handoff?.id !== close.handoffId || handoff.candidateSha !== close.candidateSha) {
      errors.push('released task ' + taskId + ' no longer matches the verified delivery');
    }
  }

  for (const release of releases.values()) {
    const state = stateFor(release.taskId);
    if (release.eligible === true && state !== 'VERIFIED' && state !== 'ARCHIVED') {
      errors.push(`release ${release.id} marks task ${release.taskId} eligible while state is ${state}`);
    }
    if (release.candidateSha) {
      const handoff = currentHandoffForTask(release.taskId, handoffs, errors);
      if (!handoff || handoff.candidateSha !== release.candidateSha) {
        errors.push(`release ${release.id} candidate does not match current handoff`);
      }
    }
  }

  return { errors, warnings, qaMode: syntheticQA ? 'SYNTHETIC_FIXTURES' : 'MANUAL_REVIEW', maps: { roles, tasks, slots, instances, claims, handoffs, qaReceipts, releases }, stateFor, currentHandoffs, claimBySlot, claimByInstance, claimHistory };
}

export function buildProjection(model, validation = validateLoadedModel(model)) {
  const { tasks, slots, instances } = validation.maps;
  const taskRows = [...tasks.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((task) => ({
      id: task.id,
      roleId: task.roleId,
      state: validation.stateFor(task.id),
      slotIds: [...task.slotIds].sort(),
    }));

  const slotRows = [...slots.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((slot) => {
      const claim = validation.claimBySlot.get(slot.id) ?? null;
      return {
        id: slot.id,
        taskId: slot.taskId,
        roleId: slot.roleId,
        state: claim ? 'CLAIMED' : validation.stateFor(slot.taskId),
        instanceId: claim?.instanceId ?? null,
        claimRef: slot.claimRef,
      };
    });

  const instanceRows = [...instances.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((instance) => {
      const claim = validation.claimByInstance.get(instance.id) ?? null;
      return {
        id: instance.id,
        roleId: instance.roleId,
        state: claim ? 'ACTIVE' : model.retiredInstances?.has(instance.id) ? 'RELEASED' : 'UNASSIGNED',
        slotId: claim?.slotId ?? null,
      };
    });

  return {
    schemaVersion: 1,
    generatedFrom: [
      'coordination/CURRENT_ROUND.md',
      'coordination/v2/config.json',
      'coordination/v2/roles.json',
      'coordination/v2/tasks/*.json',
      'coordination/v2/slots/*.json',
      'coordination/v2/instances/*.json',
      'coordination/v2/claims/*.json',
      'coordination/v2/handoffs/*.json',
      'coordination/v2/qa/*.json',
      ...(model.remoteClaimAuthorityHead ? ['coordination/v2/claim-events/**/*.json'] : []),
    ],
    legacyCompatibility: model.round,
    v2: {
      qaMode: validation.qaMode,
      claimAuthorityRef: model.configDoc?.claimAuthorityRef ?? null,
      claimAuthorityHead: model.remoteClaimAuthorityHead ?? null,
      ...(model.contractsHead ? { contractsHead: model.contractsHead } : {}),
      tasks: taskRows,
      slots: slotRows,
      instances: instanceRows,
    },
  };
}

export function projectionText(projection) {
  return JSON.stringify(projection, null, 2) + '\n';
}

export function checkProjection(model, projectionPath = join(model.root ?? '.', 'coordination/v2/CURRENT.json')) {
  const validation = validateLoadedModel(model);
  const expected = projectionText(buildProjection(model, validation));
  const actual = readFileSync(projectionPath, 'utf8');
  return {
    ...validation,
    projectionMatches: actual === expected,
    expected,
    actual,
    projectionPath: relative(model.root ?? '.', projectionPath),
  };
}

export function writeProjection(model, projectionPath = join(model.root ?? '.', 'coordination/v2/CURRENT.json')) {
  const validation = validateLoadedModel(model);
  if (validation.errors.length) throw new Error(validation.errors.join('\n'));
  const content = projectionText(buildProjection(model, validation));
  writeFileSync(projectionPath, content);
  return content;
}
