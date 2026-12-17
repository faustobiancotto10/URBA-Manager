// Experimental composition only. No official rules or simulation.
import {validateSportLog} from '../sport-validation.mjs';
import {canonicalJSON} from '../deterministic.ts';
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const reject=code=>({accepted:false,reasonCodes:[code]});
const requireThat=(condition,code)=>{if(!condition)throw Error(code)};
const equal=(a,b)=>canonicalJSON(a)===canonicalJSON(b);
const add=(a,b)=>{const n=a+b;requireThat(nat(n),'AGGREGATE_OVERFLOW');return n};
const scopeFor=(f)=>({universeId:f.input.universeId,fixtureId:f.input.fixtureId,resultRevision:f.resultRevision});
function validate(f,events){
  const r=validateSportLog(f.input,f.pins,scopeFor(f),events);
  if(r.status!=='COMPLETED')return null;
  const exposureMs=Object.fromEntries(Object.entries(r.minutesPlayed).map(([id,min])=>{const ms=Math.round(min*60000);requireThat(nat(ms)&&Math.abs(ms-min*60000)<1e-6,'EXPOSURE_UNIT');return [id,ms]}));
  return {fixtureId:f.input.fixtureId,resultRevision:f.resultRevision,score:r.score,exposureMs};
}
function catalog(state,universeId){
  requireThat(exact(state,['fixtures','results','table','exposureMs'])&&Array.isArray(state.fixtures)&&Array.isArray(state.results),'INTEGRATION_STATE');
  const fixtures=new Map(),teams=new Set(),players=new Set();
  for(const f of state.fixtures){
    requireThat(exact(f,['input','pins','resultRevision'])&&token(f.input?.fixtureId)&&f.input.universeId===universeId&&f.pins?.universeId===universeId&&f.pins.fixtureId===f.input.fixtureId&&nat(f.resultRevision)&&f.resultRevision>0&&!fixtures.has(f.input.fixtureId),'FIXTURE_CATALOG');
    fixtures.set(f.input.fixtureId,f);
    for(const t of [f.pins.homeTeamId,f.pins.awayTeamId]){requireThat(token(t),'TEAM_ID');teams.add(t)}
    for(const p of f.input.snapshots){requireThat(token(p.playerId),'PLAYER_ID');players.add(p.playerId)}
  }
  return {fixtures,teams,players};
}
// Rebuild exclusively from pinned catalog and validated append-only log.
export function reconstruct(state,universeId,log){
  const {fixtures,teams,players}=catalog(state,universeId);
  requireThat(Array.isArray(log),'INTEGRATION_LOG');
  const table=new Map([...teams].map(id=>[id,{played:0,points:0,pointsFor:0,pointsAgainst:0}]));
  const exposure=new Map([...players].map(id=>[id,0])),results=[],confirmed=new Set();
  let offset=0;
  while(offset<log.length){
    const first=log[offset],f=fixtures.get(first?.fixtureId);
    requireThat(f&&!confirmed.has(f.input.fixtureId),'DUPLICATE_OR_UNKNOWN_FIXTURE_LOG');
    let end=offset+1;
    while(end<log.length&&log[end].fixtureId===first.fixtureId)end++;
    const r=validate(f,log.slice(offset,end));
    requireThat(r!==null,'UNCONFIRMED_STORED_LOG');
    const home=f.pins.homeTeamId,away=f.pins.awayTeamId;
    for(const [t,o] of [[home,away],[away,home]]){
      const row=table.get(t),s=r.score[t],opp=r.score[o];
      row.played=add(row.played,1);row.points=add(row.points,s>opp?4:s===opp?2:0);
      row.pointsFor=add(row.pointsFor,s);row.pointsAgainst=add(row.pointsAgainst,opp);
    }
    for(const [id,ms] of Object.entries(r.exposureMs))exposure.set(id,add(exposure.get(id),ms));
    results.push(r);confirmed.add(r.fixtureId);offset=end;
  }
  return {results,table:Object.fromEntries(table),exposureMs:Object.fromEntries(exposure)};
}
export function initialState(universeId,fixtures){
  const state={fixtures,results:[],table:{},exposureMs:{}};
  return {...state,...reconstruct(state,universeId,[])};
}
// Synchronous reducer; adapter computes hash and commits atomically.
export function confirmFixture(envelope,command){
  const {state,universeId,log}=envelope;
  if(command.universeId!==universeId)return reject('UNIVERSE_MISMATCH');
  if(command.type!=='CONFIRM_FIXTURE'||!exact(command.payload,['fixtureId','resultRevision','log']))return reject('INVALID_FIXTURE_COMMAND');
  const p=command.payload;
  if(!token(p.fixtureId)||!nat(p.resultRevision)||!Array.isArray(p.log))return reject('INVALID_FIXTURE_COMMAND');
  // Corrupted domain state is an integrity failure, not a business rejection.
  const rebuilt=reconstruct(state,universeId,log);
  requireThat(equal(rebuilt,{results:state.results,table:state.table,exposureMs:state.exposureMs})&&envelope.eventCursor===log.length&&equal(envelope.cursors,log.length?{fixtureEvents:log.length}:{}),'DOMAIN_STATE_MISMATCH');
  const f=state.fixtures.find(x=>x.input.fixtureId===p.fixtureId);
  if(!f)return reject('UNKNOWN_FIXTURE');
  if(state.results.some(x=>x.fixtureId===p.fixtureId))return reject('FIXTURE_ALREADY_CONFIRMED');
  if(p.resultRevision!==f.resultRevision)return reject('RESULT_REVISION_MISMATCH');
  let result;
  try{result=validate(f,p.log)}catch{return reject('INVALID_SPORT_LOG')}
  if(!result)return reject('INTERRUPTED_SPORT_LOG');
  const next=reconstruct(state,universeId,[...log,...p.log]);
  return {accepted:true,state:{fixtures:state.fixtures,...next},simDate:envelope.simDate,appendEvents:p.log,cursors:{fixtureEvents:log.length+p.log.length},resultRef:p.fixtureId};
}
