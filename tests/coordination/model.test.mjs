import test from 'node:test';
import assert from 'node:assert/strict';
import {loadV2Model, validateLoadedModel} from '../../scripts/lib/coord-v2-model.mjs';
const base='c4020b6abc70fc6e8256b36cc18e3bc63d1f9e9a';
const entry=(value)=>({path:'fixture.json',value});
function fixture(){const m=loadV2Model(process.cwd());m.tasksEntries=['a','b'].map(id=>entry({id,roleId:'rosendo',baseSha:base,lineageBaseSha:base,inputShas:[],dependencies:[],slotIds:[id+'-s'],qaRequired:true}));m.slotsEntries=['a','b'].map(id=>entry({id:id+'-s',taskId:id,roleId:'rosendo',baseSha:base,branchRef:'refs/heads/work/'+id,claimRef:'refs/heads/coord-v2-claims/legacy-'+id,ownedPaths:['trial/'+id+'/**']}));m.instancesEntries=['i','j'].map(id=>entry({id,roleId:'rosendo'}));return m;}
function claim(id,instance){return entry({id:'claim:'+id,slotId:id+'-s',taskId:id,roleId:'rosendo',instanceId:instance,expectedParentSha:base});}
test('clean foundation has ten identities and no claims',()=>{const m=loadV2Model(process.cwd());assert.equal(m.rolesDoc.roles.length,10);assert.equal(m.claimsEntries.length,0);assert.deepEqual(validateLoadedModel(m,{strictGit:true}).errors,[]);});
test('disjoint claims coexist',()=>{const m=fixture();m.claimsEntries=[claim('a','i'),claim('b','j')];assert.deepEqual(validateLoadedModel(m,{strictGit:true}).errors,[]);});
test('same instance in two slots is rejected',()=>{const m=fixture();m.claimsEntries=[claim('a','i'),claim('b','i')];assert.ok(validateLoadedModel(m,{strictGit:true}).errors.some(e=>e.includes('occupies multiple slots')));});
test('overlapping paths are rejected',()=>{const m=fixture();m.slotsEntries[1].value.ownedPaths=['trial/a/sub/**'];m.claimsEntries=[claim('a','i'),claim('b','j')];assert.ok(validateLoadedModel(m,{strictGit:true}).errors.some(e=>e.includes('ownedPaths overlap')));});
test('dependency without approved handoff blocks claim',()=>{const m=fixture();m.tasksEntries[1].value.dependencies=['a'];m.claimsEntries=[claim('b','j')];assert.ok(validateLoadedModel(m,{strictGit:true}).errors.some(e=>e.includes('unsatisfied dependency')));});
