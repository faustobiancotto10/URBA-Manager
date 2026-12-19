import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareCommand,initialEnvelope,verifyEnvelope,sealBody,classify,prepareNext} from './persistence/envelope.mjs';
import {canonicalHash} from './deterministic.ts';
const manifest=Object.fromEntries(['schemaVersion','catalogVersion','contractsVersion','engineVersion','rulesetId','rulesetVersion','rngVersion','configVersion','calibrationVersion','hashVersion'].map(k=>[k,'v1']));
const initial={simDate:'2027-01-01',seed:'00112233445566778899aabbccddeeff',state:{n:0}};
const cmd={universeId:'u',commandId:'c',expectedRevision:0,type:'advance',payload:{b:1,a:2}};
const accepted={accepted:true,state:{n:1},simDate:'2027-01-02',appendEvents:[{id:'e1'}],cursors:{window:1},resultRef:'r1'};
const base=()=>initialEnvelope(manifest,'u',initial);
test('request hash internal, excludes key and canonicalizes order',async()=>{
  const p=await prepareCommand(cmd);
  assert.equal(p.requestHash,await canonicalHash({type:cmd.type,payload:cmd.payload,expectedRevision:0}));
  assert.equal(p.requestHash,(await prepareCommand({...cmd,commandId:'d',payload:{a:2,b:1}})).requestHash);
  for(const delta of [{type:'other'},{expectedRevision:1},{payload:{a:3}}])assert.notEqual(p.requestHash,(await prepareCommand({...cmd,...delta})).requestHash);
});
test('command refuses malformed shape, revision, Unicode and non-JSON',async()=>{
  for(const delta of [{expectedRevision:-1},{expectedRevision:2**53},{type:null},{universeId:'bad id'},{payload:'\ud800'},{payload:{a:undefined}},{payload:NaN},{extra:1}])await assert.rejects(prepareCommand({...cmd,...delta}));
});
test('envelope verifies checksum and manifest',async()=>{
  const b=await base();assert.deepEqual(await verifyEnvelope(b,manifest,'u'),b);
  await assert.rejects(verifyEnvelope({...b,state:{n:9}},manifest,'u'),/CHECKSUM_MISMATCH/);
  await assert.rejects(verifyEnvelope(b,{...manifest,engineVersion:'v2'},'u'),/MANIFEST_MISMATCH/);
  await assert.rejects(verifyEnvelope(b,manifest,'v'),/INVALID_ENVELOPE/);
});
test('recomputed checksum does not bypass structural validation',async()=>{
  const {checksum,...b}=await base();
  for(const delta of [{eventCursor:1},{simDate:'2027-02-30'},{revision:-1},{seed:'bad'},{cursors:{w:-1}},{receipts:[{}]}]){
    const broken={...b,...delta};await assert.rejects(verifyEnvelope({...broken,checksum:await canonicalHash(broken)},manifest,'u'));
  }
});
test('accepted command seals state log cursors and receipt together',async()=>{
  const p=await prepareCommand(cmd), b=await base(), n=await prepareNext(b,p,accepted,manifest);
  assert.equal(n.envelope.revision,1);assert.equal(n.envelope.eventCursor,1);assert.deepEqual(n.envelope.log,[{id:'e1'}]);
  assert.deepEqual(n.envelope.state,{n:1});assert.deepEqual(n.envelope.cursors,{window:1});
  assert.deepEqual(n.envelope.receipts,[n.receipt]);await verifyEnvelope(n.envelope,manifest,'u');
  assert.equal(b.revision,0);
});
test('replay precedes revision and conflict covers payload/revision',async()=>{
  const p=await prepareCommand(cmd),n=await prepareNext(await base(),p,accepted,manifest);
  assert.deepEqual(classify(n.envelope,p),{kind:'REPLAY',receipt:n.receipt});
  for(const delta of [{payload:null},{expectedRevision:1}])assert.equal(classify(n.envelope,await prepareCommand({...cmd,...delta})).kind,'IDEMPOTENCY_CONFLICT');
  assert.equal(classify(n.envelope,await prepareCommand({...cmd,commandId:'d'})).kind,'STALE_REVISION');
});
test('domain rejection only records receipt, without advance',async()=>{
  const b=await base(),p=await prepareCommand(cmd),n=await prepareNext(b,p,{accepted:false,reasonCodes:['NOT_READY']},manifest);
  assert.equal(n.envelope.revision,0);assert.deepEqual(n.envelope.state,b.state);assert.deepEqual(n.envelope.log,[]);
  assert.deepEqual(n.envelope.cursors,{});assert.equal(n.receipt.accepted,false);assert.equal(classify(n.envelope,p).kind,'REPLAY');
  await assert.rejects(prepareNext(b,p,{accepted:false,reasonCodes:['BAD'],state:{}},manifest),/INVALID_DECISION/);
});
test('revision overflow is refused before increment',async()=>{
  const {checksum,...b}=await base(),e=await sealBody({...b,revision:Number.MAX_SAFE_INTEGER},manifest,'u');
  const p=await prepareCommand({...cmd,expectedRevision:Number.MAX_SAFE_INTEGER});
  await assert.rejects(prepareNext(e,p,accepted,manifest),/REVISION_OVERFLOW/);
});
test('invalid decision dates/cursors/JSON are rejected',async()=>{
  const b=await base(),p=await prepareCommand(cmd);
  for(const delta of [{simDate:'2026-12-31'},{cursors:{w:Infinity}},{state:'\udc00'},{appendEvents:[,1]},{resultRef:42}])await assert.rejects(prepareNext(b,p,{...accepted,...delta},manifest));
});
test('receipt duplicate and foreign universe rejected even when checksum recomputed',async()=>{
  const n=await prepareNext(await base(),await prepareCommand(cmd),accepted,manifest),{checksum,...b}=n.envelope;
  for(const receipts of [[n.receipt,n.receipt],[{...n.receipt,universeId:'v'}]]){const e={...b,receipts};await assert.rejects(verifyEnvelope({...e,checksum:await canonicalHash(e)},manifest,'u'),/INVALID_RECEIPT/);}
});
