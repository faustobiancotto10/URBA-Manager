// Experimental save boundary, not domain validation or an approved contract.
import {canonicalJSON, canonicalHash, validateManifest, assertSameManifest} from '../deterministic.ts';
const own=(x,k)=>Object.hasOwn(x,k);
const token=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(x);
const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[a-f0-9]+$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function requireThat(ok,code){if(!ok)throw Error(code);}
export function snapshot(x){return JSON.parse(canonicalJSON(x));}
function exact(x,keys,code){requireThat(record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k)),code);}
function date(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;}
const commandKeys=['universeId','commandId','expectedRevision','type','payload'];
export async function prepareCommand(input){
  const c=snapshot(input);
  exact(c,commandKeys,'INVALID_COMMAND');
  requireThat(token(c.universeId)&&token(c.commandId)&&nat(c.expectedRevision)&&token(c.type),'INVALID_COMMAND');
  const requestHash=await canonicalHash({type:c.type,payload:c.payload,expectedRevision:c.expectedRevision});
  return {command:c,requestHash};
}
const bodyKeys=['manifest','universeId','simDate','seed','revision','state','eventCursor','log','cursors','receipts'];
function checkBody(b,manifest,universeId){
  exact(b,bodyKeys,'INVALID_ENVELOPE');
  validateManifest(b.manifest);assertSameManifest(b.manifest,manifest);
  requireThat(token(b.universeId)&&b.universeId===universeId&&date(b.simDate)&&hex(b.seed,32)&&nat(b.revision),'INVALID_ENVELOPE');
  requireThat(Array.isArray(b.log)&&nat(b.eventCursor)&&b.eventCursor===b.log.length&&record(b.cursors)&&Object.values(b.cursors).every(nat)&&Array.isArray(b.receipts),'INVALID_ENVELOPE');
  const ids=new Set(),acceptedRevisions=new Set();
  for(const rec of b.receipts){
    exact(rec,['universeId','commandId','requestHash','accepted','newRevision','reasonCodes','resultRef'],'INVALID_RECEIPT');
    requireThat(rec.universeId===universeId&&token(rec.commandId)&&!ids.has(rec.commandId)&&hex(rec.requestHash,64)&&typeof rec.accepted==='boolean'&&nat(rec.newRevision)&&rec.newRevision<=b.revision&&Array.isArray(rec.reasonCodes)&&rec.reasonCodes.every(token)&&(rec.resultRef===null||token(rec.resultRef)),'INVALID_RECEIPT');
    requireThat(rec.accepted?(rec.newRevision>0&&!acceptedRevisions.has(rec.newRevision)&&rec.reasonCodes.length===0):(rec.reasonCodes.length>0&&rec.resultRef===null),'INVALID_RECEIPT');
    if(rec.accepted)acceptedRevisions.add(rec.newRevision);
    ids.add(rec.commandId);
  }
  return b;
}
export async function sealBody(body,manifest,universeId){
  const b=checkBody(snapshot(body),manifest,universeId);
  return {...b,checksum:await canonicalHash(b)};
}
export async function verifyEnvelope(raw,manifest,universeId){
  const e=snapshot(raw);
  exact(e,[...bodyKeys,'checksum'],'INVALID_ENVELOPE');
  const {checksum,...body}=e;
  requireThat(hex(checksum,64)&&checksum===await canonicalHash(body),'CHECKSUM_MISMATCH');
  checkBody(body,manifest,universeId);
  return e;
}
export async function initialEnvelope(manifest,universeId,initial){
  const m=snapshot(manifest),i=snapshot(initial);
  exact(i,['simDate','seed','state'],'INVALID_INITIAL');
  return sealBody({manifest:m,universeId,simDate:i.simDate,seed:i.seed,revision:0,state:i.state,eventCursor:0,log:[],cursors:{},receipts:[]},m,universeId);
}
export function classify(envelope,prepared){
  const {command:c,requestHash}=prepared;
  requireThat(c.universeId===envelope.universeId,'UNIVERSE_MISMATCH');
  const prior=envelope.receipts.find(x=>x.commandId===c.commandId);
  if(prior)return prior.requestHash===requestHash?{kind:'REPLAY',receipt:snapshot(prior)}:{kind:'IDEMPOTENCY_CONFLICT'};
  return c.expectedRevision===envelope.revision?{kind:'READY'}:{kind:'STALE_REVISION'};
}
// This reducer is internal, called only with a verified envelope and prepared command.
// Accepted decisions append log entries; rejected decisions cannot modify state.
// Domain-specific decision must be pure/deterministic; it may run again on collision.
export async function prepareNext(envelope,prepared,decision,manifest){
  requireThat(classify(envelope,prepared).kind==='READY','NOT_READY');
  const d=snapshot(decision), {command:c,requestHash}=prepared;
  requireThat(record(d)&&typeof d.accepted==='boolean','INVALID_DECISION');
  const {checksum,...body}=snapshot(envelope);
  let next=body,reasonCodes=[],resultRef=null;
  if(d.accepted){
    exact(d,['accepted','state','simDate','appendEvents','cursors','resultRef'],'INVALID_DECISION');
    requireThat(body.revision<Number.MAX_SAFE_INTEGER,'REVISION_OVERFLOW');
    requireThat(Array.isArray(d.appendEvents)&&date(d.simDate)&&d.simDate>=body.simDate&&record(d.cursors)&&Object.values(d.cursors).every(nat)&&(d.resultRef===null||token(d.resultRef)),'INVALID_DECISION');
    const log=[...body.log,...d.appendEvents];
    next={...body,revision:body.revision+1,state:d.state,simDate:d.simDate,log,eventCursor:log.length,cursors:d.cursors};
    resultRef=d.resultRef;
  }else{
    exact(d,['accepted','reasonCodes'],'INVALID_DECISION');
    requireThat(Array.isArray(d.reasonCodes)&&d.reasonCodes.length>0&&d.reasonCodes.every(token),'INVALID_DECISION');
    reasonCodes=d.reasonCodes;
  }
  const receipt={universeId:c.universeId,commandId:c.commandId,requestHash,accepted:d.accepted,newRevision:next.revision,reasonCodes,resultRef};
  next={...next,receipts:[...next.receipts,receipt]};
  return {envelope:await sealBody(next,manifest,c.universeId),receipt:snapshot(receipt)};
}
