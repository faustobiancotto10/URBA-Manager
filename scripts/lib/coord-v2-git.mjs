import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SHA = /^[0-9a-f]{40}$/;
export const RECORD_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;
export const TRIAL_PREFIX = 'refs/heads/pilot/r000-lipo-trial/';
const AUTHORITY_PREFIX = 'refs/heads/coord-v2-claims/';
const TASK_RECORDS = 'coordination/v2/';
const CLAIMS = TASK_RECORDS + 'claims/';
const EVENTS = TASK_RECORDS + 'claim-events/';
const FROZEN = [
  'coordination/CURRENT_ROUND.md', 'coordination/agents',
  ...['config.json', 'roles.json', 'tasks', 'slots', 'instances'].map((path) => TASK_RECORDS + path),
];

export function git(root, args, options = {}) {
  const result = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, ...options.env },
    input: options.input,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || 'git ' + args[0] + ' failed');
  return result.stdout;
}

export function refHead(root, remote, ref) {
  if (!ref.startsWith('refs/heads/')) throw new Error('expected a branch ref: ' + ref);
  git(root, ['check-ref-format', ref]);
  const response = git(root, ['ls-remote', '--exit-code', '--heads', '--', remote, ref]).trim();
  const [head, foundRef] = response.split('\t');
  if (!SHA.test(head) || foundRef !== ref) throw new Error('could not resolve exact ref ' + ref);
  return head;
}

export function ensureCommit(root, remote, sha) {
  if (!SHA.test(sha)) throw new Error('invalid commit SHA: ' + sha);
  try {
    if (git(root, ['cat-file', '-t', sha]).trim() === 'commit') return;
  } catch {
    git(root, ['fetch', '--no-tags', '--', remote, sha]);
  }
  if (git(root, ['cat-file', '-t', sha]).trim() !== 'commit') throw new Error('expected commit: ' + sha);
}

export function readRecord(root, revision, path) {
  if (!SHA.test(revision)) throw new Error('invalid snapshot commit SHA: ' + revision);
  return JSON.parse(git(root, ['show', revision + ':' + path]));
}

export function recordPaths(root, revision, dir) {
  return git(root, ['ls-tree', '-r', '-z', '--name-only', revision, '--', dir])
    .split('\0').filter((path) => path.endsWith('.json'));
}

export function isAncestor(root, base, head) {
  try {
    git(root, ['merge-base', '--is-ancestor', base, head]);
    return true;
  } catch {
    return false;
  }
}

export function authorityRefs(config) {
  const authorityRef = config.claimAuthorityRef;
  const contractsRef = config.contractsRef ?? 'refs/heads/main';
  const isTrial = typeof authorityRef === 'string' && authorityRef.startsWith(TRIAL_PREFIX);
  if (isTrial ? !contractsRef.startsWith(TRIAL_PREFIX) :
    !authorityRef?.startsWith(AUTHORITY_PREFIX) || contractsRef !== 'refs/heads/main') {
    throw new Error('invalid authority or contracts ref: ' + authorityRef + ' / ' + contractsRef);
  }
  if (contractsRef === authorityRef) throw new Error('authority and contracts must use separate refs');
  return { authorityRef, contractsRef, isTrial };
}

export function claimRoundAllowed(round, isTrial) {
  return isTrial && round.roundId === 'R000' && round.roundState === 'PILOT_DRAFT';
}

export function workRefError(root, ref, { authorityRef, contractsRef, isTrial }) {
  if (typeof ref !== 'string' || !ref.startsWith('refs/heads/')) return 'invalid branchRef';
  try {
    git(root, ['check-ref-format', ref]);
  } catch {
    return 'invalid branchRef';
  }
  if (ref === authorityRef || ref === contractsRef || ref.startsWith(AUTHORITY_PREFIX) ||
      ref.startsWith('refs/heads/setup/') || ref === 'refs/heads/main' || ref === 'refs/heads/master' ||
      ref === 'refs/heads/pilot/r000-lipo-fixes') {
    return 'reserved branchRef';
  }
  if (isTrial !== ref.startsWith(TRIAL_PREFIX)) return 'branchRef is outside its authorized namespace';
  return null;
}

export function claimPath(slotId) {
  if (!RECORD_ID.test(slotId)) throw new Error('invalid slot ID');
  return CLAIMS + slotId + '.json';
}

export function eventPath(slotId, kind, parent) {
  return EVENTS + slotId + '/' + kind + '-from-' + parent + '.json';
}

export function reconstructLedger(root, authorityHead, contractsHead, readSnapshot, validateStep) {
  const seed = git(root, ['merge-base', authorityHead, contractsHead]).trim();
  if (recordPaths(root, seed, CLAIMS).length || recordPaths(root, seed, EVENTS).length) {
    throw new Error('authority seed must have an empty claim ledger');
  }
  const frozenChanges = git(root, ['diff', '--no-renames', '--name-only', '-z', seed, contractsHead, '--', ...FROZEN]);
  if (frozenChanges) throw new Error('authority and canonical frozen contract snapshot differ');
  let prior = seed;
  let priorContractsSha = seed;
  const claimsByPath = new Map();
  const claimHistory = new Map();
  const retiredInstances = new Set();
  const closedTasks = new Map();
  const revisions = git(root, ['rev-list', '--reverse', '--first-parent', seed + '..' + authorityHead]).trim();
  for (const revision of revisions.split('\n').filter(Boolean)) {
    const [parent, anotherParent] = git(root, ['show', '-s', '--format=%P', revision]).trim().split(' ');
    if (anotherParent || parent !== prior) throw new Error('authority ledger must be linear');
    const paths = git(root, ['diff', '--no-renames', '--name-only', '-z', prior, revision, '--']).split('\0').filter(Boolean);
    const path = paths.find((file) => file.startsWith(CLAIMS));
    const slotId = path?.slice(CLAIMS.length, -5);
    if (!path || !RECORD_ID.test(slotId) || path !== claimPath(slotId)) {
      throw new Error('authority commit must modify exactly one slot claim');
    }
    const old = claimsByPath.get(path);
    const removed = !recordPaths(root, revision, path).includes(path);
    const claim = removed ? null : readRecord(root, revision, path);
    const kind = removed ? 'release' : 'reassign';
    const eventFile = eventPath(slotId, kind, prior);
    const event = old ? readRecord(root, revision, eventFile) : null;
    if (paths.length !== (old ? 2 : 1) || (old && !paths.includes(eventFile)) || (removed && !old)) {
      throw new Error('unexpected authority mutation paths for slot ' + slotId);
    }

    const contractsSha = event?.contractsSha ?? claim?.contractsSha;
    if (!SHA.test(contractsSha) || !isAncestor(root, priorContractsSha, contractsSha) ||
        !isAncestor(root, contractsSha, contractsHead)) {
      throw new Error('authority mutation must reference a canonical contracts snapshot');
    }
    const snapshot = readSnapshot(contractsSha);
    if (git(root, ['diff', '--no-renames', '--name-only', '-z', seed, contractsSha, '--', ...FROZEN])) {
      throw new Error('frozen contracts changed during authority history');
    }
    validateStep({ snapshot, active: [...claimsByPath.values()], claimHistory, retiredInstances,
      closedTasks, claim, old, event, kind, slotId, parent: prior, contractsSha });

    if (old) {
      const closed = claimHistory.get(old.sourceHeadSha);
      closed.closed = event;
      closed.handoffsAtClose = new Map(snapshot.handoffsEntries.map(({ value }) => [value.id, value]));
      retiredInstances.add(old.value.instanceId);
      if (removed) closedTasks.set(old.value.taskId, event);
    }
    if (claim) {
      const entry = { path, value: claim, sourceHeadSha: revision, sourceParentSha: prior };
      claimsByPath.set(path, entry);
      claimHistory.set(revision, { claim, closed: null });
    } else {
      claimsByPath.delete(path);
    }
    prior = revision;
    priorContractsSha = contractsSha;
  }
  return { claimsEntries: [...claimsByPath.values()], claimHistory, retiredInstances, closedTasks };
}

export function makeLedgerCommit(root, parent, changes, message) {
  const directory = mkdtempSync(join(tmpdir(), 'coord-v2-index-'));
  const env = { GIT_INDEX_FILE: join(directory, 'index') };
  try {
    git(root, ['read-tree', parent], { env });
    for (const [path, record] of changes) {
      if (record === null) {
        git(root, ['update-index', '--force-remove', '--', path], { env });
      } else {
        const blob = git(root, ['hash-object', '-w', '--stdin'], {
          input: JSON.stringify(record, null, 2) + '\n',
        }).trim();
        git(root, ['update-index', '--add', '--cacheinfo', '100644', blob, path], { env });
      }
    }
    const tree = git(root, ['write-tree'], { env }).trim();
    return git(root, ['commit-tree', tree, '-p', parent, '-m', message]).trim();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
