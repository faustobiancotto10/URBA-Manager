import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { claimPath, makeLedgerCommit } from '../../scripts/lib/coord-v2-git.mjs';
import { loadRemoteV2Model, validateLoadedModel } from '../../scripts/lib/coord-v2-model.mjs';

const runFile = promisify(execFile);

const prefix = 'refs/heads/pilot/r000-lipo-trial/';
const trialContractsRef = prefix + 'contracts';
const trialAuthorityRef = prefix + 'authority';
const authorityRef = trialAuthorityRef;
const contractsRef = trialContractsRef;
const scripts = resolve('scripts');

function setup(t, { round = 'PILOT_DRAFT', frozenDrift = false, overlap = false, manual = false } = {}) {
  const authorityRef = manual ? 'refs/heads/coord-v2-claims/authority' : trialAuthorityRef;
  const contractsRef = manual ? 'refs/heads/main' : trialContractsRef;
  const workPrefix = manual ? 'refs/heads/work/' : prefix;
  const home = mkdtempSync(join(tmpdir(), 'coord-v2-ledger-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const root = join(home, 'work');
  mkdirSync(root);
  const remote = join(home, 'remote.git');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const json = (path, value) => {
    const file = join(root, 'coordination/v2', path + '.json');
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, JSON.stringify({ schemaVersion: 1, ...value }) + '\n');
  };
  const commit = (message) => {
    git('add', '.');
    git('commit', '-qm', message);
    return git('rev-parse', 'HEAD');
  };
  const push = (revision, ref) => git('push', 'origin', revision + ':' + ref);
  const run = (env, name, ...args) => spawnSync(process.execPath, [join(scripts, 'coord-v2-' + name + '.mjs'),
    '--remote', 'origin', ...args], { cwd: root, encoding: 'utf8', env });
  const command = (name, ...args) => run(process.env, name, ...args);
  const withPushWrapper = (afterPush) => {
    const bin = join(home, 'bin');
    mkdirSync(bin);
    const wrapper = join(bin, 'git');
    writeFileSync(wrapper, [
      '#!/bin/sh',
      'if [ "$1" = push ]; then',
      '  "$REAL_GIT" "$@" || exit "$?"',
      ...afterPush,
      'fi',
      'exec "$REAL_GIT" "$@"',
    ].join('\n') + '\n');
    chmodSync(wrapper, 0o755);
    const realGit = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
    const env = { ...process.env, PATH: bin + ':' + process.env.PATH, ORIGINAL_PATH: process.env.PATH,
      REAL_GIT: realGit, NODE_BIN: process.execPath, REASSIGN: join(scripts, 'coord-v2-reassign.mjs') };
    return (name, ...args) => run(env, name, ...args);
  };
  git('init', '-q');
  git('config', 'user.name', 'Coordination Test');
  git('config', 'user.email', 'coordination@example.test');
  git('init', '-q', '--bare', remote);
  git('remote', 'add', 'origin', remote);
  cpSync('coordination', join(root, 'coordination'), { recursive: true });
  const base = commit('trial starting point');
  json('config', { claimAuthorityRef: authorityRef, contractsRef });
  writeFileSync(join(root, 'coordination/CURRENT_ROUND.md'), 'Round: R000\nStatus: ' + round + '\n');
  const task = (id, roleId, dependencies = []) => {
    json('tasks/' + id, { id, roleId, baseSha: base, dependencies, inputShas: [],
      slotIds: [id + '-slot'], qaRequired: true });
    json('slots/' + id + '-slot', { id: id + '-slot', taskId: id, roleId, baseSha: base,
      branchRef: workPrefix + 'work-' + id, claimRef: 'refs/heads/coord-v2-claims/' + id,
      ownedPaths: ['trial/' + (overlap && id === 'b' ? 'a/sub' : id) + '/**'] });
  };
  task('a', 'rosendo');
  task('b', 'bottino');
  task('c', 'rosendo', ['a']);
  task('d', 'rosendo');
  json('instances/first', { id: 'first', roleId: 'rosendo', githubLogin: 'writer' });
  json('instances/second', { id: 'second', roleId: 'bottino', githubLogin: 'auditor' });
  json('instances/next', { id: 'next', roleId: 'rosendo', replacementOf: 'first', githubLogin: 'writer' });
  json('instances/consumer', { id: 'consumer', roleId: 'rosendo', githubLogin: 'writer' });
  json('instances/auditor', { id: 'auditor', roleId: 'el-andy', githubLogin: 'auditor' });
  const seed = commit('freeze pilot contracts');
  push(seed, authorityRef);
  push(seed, contractsRef);
  if (frozenDrift) {
    json('instances/drift', { id: 'drift', roleId: 'rosso' });
    push(commit('changed canonical contracts'), contractsRef);
  }
  const write = (path, content) => {
    const fullPath = join(root, path);
    mkdirSync(join(fullPath, '..'), { recursive: true });
    writeFileSync(fullPath, content);
  };
  const work = (filename, initial = base, branch = 'work-a') => {
    git('switch', '--detach', initial);
    write('trial/a/' + filename, filename + '\n');
    const result = commit('work ' + filename);
    push(result, workPrefix + branch);
    git('switch', '--detach', seed);
    return result;
  };
  const readRemote = (ref) => git('ls-remote', 'origin', ref).split('\t')[0];
  const deliver = ({ id, candidateSha, claimSha, instanceId, supersedes = null,
    verdict, workHeadSha = candidateSha, synthetic = true, publish = true }) => {
    git('switch', '--detach', readRemote(contractsRef));
    json('handoffs/' + id, { id, taskId: 'a', slotId: 'a-slot', instanceId, claimSha,
      candidateSha, supersedes, workRef: workPrefix + 'work-a', workHeadSha, evidence: ['trial work inspected'] });
    if (verdict) json('qa/review-' + id, { id: 'review-' + id, taskId: 'a', handoffId: id,
      candidateSha, verdict, reviewer: 'auditor', synthetic, evidence: ['reviewed exact trial candidate'] });
    const delivery = commit('record ' + id);
    if (publish) push(delivery, contractsRef);
    git('switch', '--detach', seed);
    return delivery;
  };
  const state = () => success(command('project', '--strict-git')).v2;
  return { root, git, json, seed, base, commit, push, write, command, work, readRemote, deliver, state, withPushWrapper };
}

function success(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test('claim fails closed during IDLE', (t) => {
  const trial = setup(t, { round: 'IDLE' });
  const result = trial.command('claim', '--slot', 'a-slot', '--instance', 'first');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /round is not authorized/);
  assert.equal(trial.readRemote(authorityRef), trial.seed);
});

test('claim rejects canonical contracts that drift from the authority seed', (t) => {
  const trial = setup(t, { frozenDrift: true });
  const result = trial.command('claim', '--slot', 'a-slot', '--instance', 'first');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /frozen contract snapshot differ/);
  assert.equal(trial.readRemote(authorityRef), trial.seed);
});

test('P4-A: disjoint roles claim separate slots and the real Git index stays intact', (t) => {
  const trial = setup(t);
  trial.write('unrelated.txt', 'staged work\n');
  trial.git('add', 'unrelated.txt');
  const index = readFileSync(join(trial.root, '.git/index'));
  const first = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const second = success(trial.command('claim', '--slot', 'b-slot', '--instance', 'second'));
  assert.equal(second.expectedParent, first.candidate);
  assert.equal(trial.git('rev-parse', 'HEAD'), trial.seed);
  assert.deepEqual(readFileSync(join(trial.root, '.git/index')), index);
  assert.equal(trial.git('diff', '--name-only', trial.seed, second.candidate),
    'coordination/v2/claims/a-slot.json\ncoordination/v2/claims/b-slot.json');
});

test('P4-B: a Git remote accepts only one of two sibling claims', async (t) => {
  const trial = setup(t);
  const candidate = (taskId) => {
    const slotId = taskId + '-slot';
    const claim = { schemaVersion: 1, id: 'claim:' + slotId, slotId, taskId,
      roleId: 'rosendo', instanceId: 'first', expectedParentSha: trial.seed, contractsSha: trial.seed };
    const head = makeLedgerCommit(trial.root, trial.seed, [[claimPath(slotId), claim]], 'candidate ' + taskId);
    const model = loadRemoteV2Model(trial.root, 'origin', { candidateHead: head });
    assert.deepEqual(validateLoadedModel(model, { strictGit: true }).errors, []);
    return [slotId, head];
  };
  const siblings = [candidate('a'), candidate('d')];
  const outcomes = await Promise.allSettled(siblings.map(([, head]) =>
    runFile('git', ['push', 'origin', head + ':' + authorityRef], { cwd: trial.root })));
  assert.equal(outcomes.filter((outcome) => outcome.status === 'fulfilled').length, 1);
  const winner = outcomes.findIndex((outcome) => outcome.status === 'fulfilled');
  assert.equal(trial.readRemote(authorityRef), siblings[winner][1]);
  const retry = trial.command('claim', '--slot', siblings[1 - winner][0], '--instance', 'first');
  assert.notEqual(retry.status, 0);
  assert.match(retry.stderr, /instance is unavailable/);
});

test('P4-B: two instances with overlapping paths cannot both claim', (t) => {
  const trial = setup(t, { overlap: true });
  success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const result = trial.command('claim', '--slot', 'b-slot', '--instance', 'second');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ownedPaths overlap/);
});

test('P4-C: reassign verifies a real checkpoint and retires the old writer', (t) => {
  const trial = setup(t);
  const first = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const checkpointSha = trial.work('checkpoint.txt');
  const reassigned = success(trial.command('reassign', '--slot', 'a-slot', '--from', 'first', '--to', 'next',
    '--checkpoint', checkpointSha));
  assert.equal(reassigned.workHeadSha, checkpointSha);
  const previousWriter = trial.command('validate', '--slot', 'a-slot', '--instance', 'first', '--claim', first.candidate);
  assert.notEqual(previousWriter.status, 0);
  assert.match(previousWriter.stderr, /no longer owns/);
  const currentWriter = trial.command('validate', '--slot', 'a-slot', '--instance', 'next', '--claim', reassigned.candidate);
  assert.equal(currentWriter.status, 0, currentWriter.stderr);
  trial.deliver({ id: 'old-writer-delivery', claimSha: first.candidate, candidateSha: checkpointSha,
    instanceId: 'first', verdict: 'APPROVE' });
  const rejected = trial.command('validate', '--strict-git');
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /not recorded before claim replacement/);
});

test('P4-D/E: exact QA gates dependencies and permits a safe atomic release', (t) => {
  const trial = setup(t);
  const first = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const original = trial.work('initial.txt');
  const dependencyState = () => trial.state().tasks.find((task) => task.id === 'c').state;
  assert.equal(dependencyState(), 'WAITING_DEPENDENCY');
  trial.deliver({ id: 'original', candidateSha: original, instanceId: 'first', claimSha: first.candidate,
    verdict: 'BLOCK' });
  assert.equal(trial.state().tasks.find((task) => task.id === 'a').state, 'BLOCKED');
  assert.equal(dependencyState(), 'WAITING_DEPENDENCY');
  const earlyRelease = trial.command('release', '--slot', 'a-slot', '--instance', 'first', '--claim', first.candidate);
  assert.match(earlyRelease.stderr, /requires a VERIFIED delivery/);
  const corrected = trial.work('correction.txt', original);
  trial.deliver({ id: 'correction', candidateSha: corrected, instanceId: 'first', claimSha: first.candidate,
    supersedes: 'original' });
  assert.equal(trial.state().tasks.find((task) => task.id === 'a').state, 'HANDOFF_READY');
  assert.equal(dependencyState(), 'WAITING_DEPENDENCY');

  trial.git('switch', '--detach', trial.readRemote(contractsRef));
  trial.json('qa/review-correction', { id: 'review-correction', taskId: 'a', handoffId: 'correction',
    candidateSha: corrected, verdict: 'APPROVE', reviewer: 'auditor', synthetic: true, evidence: ['review of the corrected SHA'] });
  trial.push(trial.commit('approve exact correction'), contractsRef);
  trial.git('switch', '--detach', trial.seed);
  assert.equal(dependencyState(), 'READY');
  const released = success(trial.command('release', '--slot', 'a-slot', '--instance', 'first', '--claim', first.candidate));
  assert.equal(released.globalProjection.v2.slots.find((slot) => slot.id === 'a-slot').state, 'VERIFIED');
  assert.equal(released.globalProjection.v2.instances.find((instance) => instance.id === 'first').state, 'RELEASED');
  assert.match(trial.command('claim', '--slot', 'a-slot', '--instance', 'consumer').stderr, /not READY/);
  success(trial.command('claim', '--slot', 'c-slot', '--instance', 'consumer'));
});

test('P4-B: a lost transport acknowledgement is resolved by rereading the exact owner', (t) => {
  const trial = setup(t);
  const command = trial.withPushWrapper(['  exit 1']);
  const result = success(command('claim', '--slot', 'a-slot', '--instance', 'first'));
  assert.equal(trial.readRemote(authorityRef), result.candidate);
});

test('a successful push is never reported as a claim win after the owner changed', (t) => {
  const trial = setup(t);
  const checkpoint = trial.work('checkpoint.txt');
  const command = trial.withPushWrapper([
    '  PATH="$ORIGINAL_PATH" "$NODE_BIN" "$REASSIGN" --slot a-slot --from first --to next --checkpoint ' + checkpoint + ' || exit "$?"',
    '  exit 0',
  ]);
  const result = command('claim', '--slot', 'a-slot', '--instance', 'first');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /writer no longer owns/);
  assert.equal(trial.state().slots.find((slot) => slot.id === 'a-slot').instanceId, 'next');
});

test('an ACTIVE non-trial round cannot use cooperative ledger writes', (t) => {
  const trial = setup(t, { round: 'ACTIVE', manual: true });
  const result = trial.command('claim', '--slot', 'a-slot', '--instance', 'first');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /round is not authorized/);
  assert.equal(trial.readRemote('refs/heads/coord-v2-claims/authority'), trial.seed);
});

test('a handoff cannot cite a candidate that exists only on a sibling branch', (t) => {
  const trial = setup(t);
  const claim = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  trial.work('branch-a.txt');
  const sibling = trial.work('branch-b.txt', trial.base, 'work-b');
  trial.deliver({ id: 'sibling', candidateSha: sibling, claimSha: claim.candidate,
    instanceId: 'first', verdict: 'APPROVE' });
  const result = trial.command('validate', '--strict-git');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not contained in assigned remote branch/);
});

test('a handoff cannot borrow a branch head that does not contain its candidate', (t) => {
  const trial = setup(t);
  const claim = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const workHeadSha = trial.work('branch-a.txt');
  const sibling = trial.work('branch-b.txt', trial.base, 'work-b');
  trial.deliver({ id: 'borrowed-head', candidateSha: sibling, workHeadSha, claimSha: claim.candidate,
    instanceId: 'first', verdict: 'APPROVE' });
  const result = trial.command('validate', '--strict-git');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /candidate .* not contained in recorded work head/);
});

test('an unmarked QA receipt cannot approve even a synthetic handoff', (t) => {
  const trial = setup(t);
  const claim = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const candidateSha = trial.work('fixture.txt');
  trial.deliver({ id: 'unmarked', candidateSha, claimSha: claim.candidate,
    instanceId: 'first', verdict: 'APPROVE', synthetic: false });
  const result = trial.command('validate', '--strict-git');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must be marked synthetic/);
});

test('handoff preflight checks unpublished contracts against the live assigned branch', (t) => {
  const trial = setup(t);
  const claim = success(trial.command('claim', '--slot', 'a-slot', '--instance', 'first'));
  const assigned = trial.work('on-branch.txt');
  const sibling = trial.work('sibling.txt', trial.base, 'work-b');
  const candidate = trial.deliver({ id: 'bad-preflight', candidateSha: sibling, claimSha: claim.candidate,
    instanceId: 'first', publish: false });
  const rejected = trial.command('validate', '--strict-git', '--contracts-candidate', candidate);
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /not contained in assigned remote branch/);
  assert.equal(trial.readRemote(contractsRef), trial.seed);

  const valid = trial.deliver({ id: 'good-preflight', candidateSha: assigned, claimSha: claim.candidate,
    instanceId: 'first', publish: false });
  const preflight = trial.command('validate', '--strict-git', '--contracts-candidate', valid);
  assert.equal(preflight.status, 0, preflight.stderr);
  trial.push(valid, contractsRef);
  const stale = trial.command('validate', '--strict-git', '--contracts-candidate', candidate);
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /current canonical head as their only parent/);
});
