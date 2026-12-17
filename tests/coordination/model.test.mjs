import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {buildProjection, loadV2Model, validateLoadedModel} from '../../scripts/lib/coord-v2-model.mjs';
const base=execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
const entry=(value)=>({path:'fixture.json',value});
function fixture(){const m=loadV2Model(process.cwd());m.tasksEntries=['a','b'].map(id=>entry({id,roleId:'rosendo',baseSha:base,lineageBaseSha:base,inputShas:[],dependencies:[],slotIds:[id+'-s'],qaRequired:true}));m.slotsEntries=['a','b'].map(id=>entry({id:id+'-s',taskId:id,roleId:'rosendo',baseSha:base,branchRef:'refs/heads/work/'+id,claimRef:'refs/heads/coord-v2-claims/legacy-'+id,ownedPaths:['trial/'+id+'/**']}));m.instancesEntries=['i','j'].map(id=>entry({id,roleId:'rosendo'}));return m;}
function claim(id,instance){return entry({id:'claim:'+id,slotId:id+'-s',taskId:id,roleId:'rosendo',instanceId:instance,expectedParentSha:base});}
test('clean foundation has ten identities and no claims',()=>{const m=loadV2Model(process.cwd());assert.equal(m.rolesDoc.roles.length,10);assert.equal(m.claimsEntries.length,0);assert.deepEqual(validateLoadedModel(m,{strictGit:true}).errors,[]);});
test('disjoint claims coexist',()=>{const m=fixture();m.claimsEntries=[claim('a','i'),claim('b','j')];assert.deepEqual(validateLoadedModel(m,{strictGit:true}).errors,[]);});
test('same instance in two slots is rejected',()=>{const m=fixture();m.claimsEntries=[claim('a','i'),claim('b','i')];assert.ok(validateLoadedModel(m,{strictGit:true}).errors.some(e=>e.includes('occupies multiple slots')));});
test('overlapping paths are rejected',()=>{const m=fixture();m.slotsEntries[1].value.ownedPaths=['trial/a/sub/**'];m.claimsEntries=[claim('a','i'),claim('b','j')];assert.ok(validateLoadedModel(m,{strictGit:true}).errors.some(e=>e.includes('ownedPaths overlap')));});
test('dependency without approved handoff blocks claim',()=>{const m=fixture();m.tasksEntries[1].value.dependencies=['a'];m.claimsEntries=[claim('b','j')];assert.ok(validateLoadedModel(m,{strictGit:true}).errors.some(e=>e.includes('unsatisfied dependency')));});

function deliveryFixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'coord-v2-model-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Coordination Test');
  git('config', 'user.email', 'coordination@example.test');
  cpSync('coordination', join(root, 'coordination'), { recursive: true });
  git('add', 'coordination');
  git('commit', '-qm', 'canonical contracts');
  const lineage = git('rev-parse', 'HEAD');
  const model = fixture();
  model.root = root;
  for (const task of model.tasksEntries) {
    task.value.baseSha = lineage;
    delete task.value.lineageBaseSha;
  }
  for (const slot of model.slotsEntries) slot.value.baseSha = lineage;
  const claimEntry = claim('a', 'i');
  claimEntry.value.id = 'claim:a-s';
  claimEntry.value.expectedParentSha = lineage;
  claimEntry.sourceHeadSha = lineage;
  model.claimsEntries = [claimEntry];
  model.instancesEntries[0].value.githubLogin = 'writer';
  model.instancesEntries.push(entry({ id: 'qa-i', roleId: 'el-andy', githubLogin: 'auditor' }));
  const candidate = (path) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), 'trial\n');
    git('add', '--', path);
    git('commit', '-qm', 'work');
    return git('rev-parse', 'HEAD');
  };
  const handoff = {
    id: 'deliver-a',
    taskId: 'a',
    candidateSha: candidate('trial/a/result.txt'),
    workRef: 'refs/heads/work/a',
    slotId: 'a-s',
    instanceId: 'i',
    claimSha: lineage,
    evidence: ['node --test: PASS'],
  };
  handoff.workHeadSha = handoff.candidateSha;
  const qa = {
    id: 'review-a',
    taskId: 'a',
    handoffId: handoff.id,
    candidateSha: handoff.candidateSha,
    verdict: 'APPROVE',
    reviewer: 'qa-i',
    evidence: ['Independent review of the test log and commit'],
  };
  model.handoffsEntries.push(entry(handoff));
  model.qaEntries.push(entry(qa));
  return { model, handoff, qa, candidate };
}

test('a handoff requires a claim even if QA is optional', (t) => {
  const { model } = deliveryFixture(t);
  model.claimsEntries = [];
  model.tasksEntries[0].value.qaRequired = false;
  model.qaEntries = [];
  const result = validateLoadedModel(model, { strictGit: true });
  assert.ok(result.errors.some((error) => error.includes('claim')));
  assert.notEqual(result.stateFor('a'), 'VERIFIED');
});

test('QA requires evidence and a registered independent auditor', (t) => {
  const { model, qa } = deliveryFixture(t);
  assert.deepEqual(validateLoadedModel(model, { strictGit: true }).errors, []);
  qa.reviewer = 'i';
  qa.evidence = [];
  const result = validateLoadedModel(model, { strictGit: true });
  assert.ok(result.errors.some((error) => error.includes('auditor')));
  assert.ok(result.errors.some((error) => error.includes('evidence')));
  assert.notEqual(result.stateFor('a'), 'VERIFIED');
});

test('candidate must exist and stay within the slot even without lineageBaseSha', (t) => {
  const { model, handoff, qa, candidate } = deliveryFixture(t);
  qa.candidateSha = handoff.candidateSha = 'f'.repeat(40);
  assert.ok(validateLoadedModel(model, { strictGit: true }).errors.some((error) => error.includes('unavailable')));
  qa.candidateSha = handoff.candidateSha = handoff.workHeadSha = candidate('other-directory/result.txt');
  assert.ok(validateLoadedModel(model, { strictGit: true }).errors.some((error) => error.includes('outside ownedPaths')));
});

test('valid evidence for a task waiting on a dependency cannot verify it or unlock its consumer', (t) => {
  const { model } = deliveryFixture(t);
  const task = model.tasksEntries[0].value;
  task.dependencies = ['b'];
  model.tasksEntries.push(entry({ ...task, id: 'c', slotIds: ['c-s'], dependencies: ['a'] }));
  model.slotsEntries.push(entry({ ...model.slotsEntries[0].value, id: 'c-s', taskId: 'c',
    branchRef: 'refs/heads/work/c', claimRef: 'refs/heads/coord-v2-claims/legacy-c', ownedPaths: ['trial/c/**'] }));
  const result = validateLoadedModel(model, { strictGit: true });
  assert.notEqual(result.stateFor('a'), 'VERIFIED');
  assert.equal(result.stateFor('c'), 'WAITING_DEPENDENCY');
});

test('a free slot reflects the dependency state of its task', () => {
  const model = fixture();
  model.tasksEntries[1].value.dependencies = ['a'];
  const projection = buildProjection(model);
  assert.equal(projection.v2.slots.find((slot) => slot.id === 'b-s').state, 'WAITING_DEPENDENCY');
});

test('a JSON approval authored by the writer cannot verify a manual delivery', (t) => {
  const { model } = deliveryFixture(t);
  model.tasksEntries[1].value.dependencies = ['a'];
  const result = validateLoadedModel(model, { strictGit: true });
  assert.equal(result.stateFor('a'), 'HANDOFF_READY');
  assert.equal(result.stateFor('b'), 'WAITING_DEPENDENCY');
  assert.equal(buildProjection(model, result).v2.qaMode, 'MANUAL_REVIEW');
});

test('qaRequired false cannot bypass the manual review gate', (t) => {
  const { model } = deliveryFixture(t);
  model.tasksEntries[0].value.qaRequired = false;
  model.qaEntries = [];
  assert.equal(validateLoadedModel(model, { strictGit: true }).stateFor('a'), 'HANDOFF_READY');
});

test('two slots cannot share the same branch even with disjoint paths', () => {
  const model = fixture();
  model.slotsEntries[1].value.branchRef = model.slotsEntries[0].value.branchRef;
  assert.ok(validateLoadedModel(model, { strictGit: true }).errors.some((error) => error.includes('shared branchRef')));
});

test('a slot cannot assign itself the foundation or a ledger ref', () => {
  for (const ref of ['refs/heads/setup/agentic-v2', 'refs/heads/coord-v2-claims/authority']) {
    const model = fixture();
    model.slotsEntries[0].value.branchRef = ref;
    assert.ok(validateLoadedModel(model, { strictGit: true }).errors.some((error) => error.includes('reserved branchRef')));
  }
});
