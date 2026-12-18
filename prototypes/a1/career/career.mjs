// Experimental career composition. UI never supplies pins, logs, reducers or decisions.
import {canonicalJSON,canonicalHash} from '../deterministic.ts';
import {makeEdition,validateEdition} from '../competition/catalog.mjs';
import {ENGINE_VERSION,RNG_VERSION,simulateMatch} from '../match/engine.mjs';
import {VERSION,createPlayerCycle,makeTrainingWindow,applyTraining,preparePlayerFixture,applyPlayerMatch,restDay,playerReadModel} from '../players/cycle.mjs';
import {reconstruct} from '../integration/confirm.mjs';
import {snapshot,requireThat as ok,prepareCommand,classify,verifyEnvelope} from '../persistence/envelope.mjs';
import {openPersistence} from '../persistence/indexeddb.mjs';
const eq=(a,b)=>canonicalJSON(a)===canonicalJSON(b);
const own=(o,k)=>Object.hasOwn(o,k);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>own(v,k));
const reject=code=>({accepted:false,reasonCodes:[code]});
export const MANIFEST=Object.freeze({schemaVersion:'career-v1',catalogVersion:'synthetic-clubs-v1',contractsVersion:'career-experimental-v1',engineVersion:ENGINE_VERSION,rulesetId:'synthetic-match-v2',rulesetVersion:'v2',rngVersion:RNG_VERSION,configVersion:VERSION,calibrationVersion:'synthetic-uncalibrated-v1',hashVersion:'restricted-json-sha256-v1'});
const dateFor=(e,day)=>{const d=new Date(e.startDate+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+day-5);return d.toISOString().slice(0,10)};
const businessErrors=new Set(['TRAINING_SCOPE','TRAINING_PLAN','TRAINING_FOCUS','TRAINING_SESSION','TRAINING_ATTENDANCE','MISSING_ATTENDANCE','PLAYER_IDEMPOTENCY_CONFLICT','PLAYER_CLOCK','PENDING_FIXTURES','PENDING_WEEK_CLOSURE','REST_WINDOW','FIXTURE_DISPOSITIONS','FIXTURE_DISPOSITION','FIXTURE_DISPOSITION_SCOPE','UNKNOWN_FIXTURE','FIXTURE_ALREADY_APPLIED','FIXTURE_CLOSED_UNPLAYED','POSITION_OR_FRONT_ROW_SHORTFALL','ROSTER_OR_FRONT_ROW_SHORTFALL']);
const rejectionCodes=new Set([...businessErrors,'INVALID_CAREER_COMMAND','NO_DOMAIN_CHANGE','ROSTER_UNAVAILABLE','MINUTES_SHORTFALL','MATCH_INTERRUPTED']);
export async function createCareerInitial(options){
  const x=snapshot(options);
  ok(exact(x,['edition','seed','constraints']),'CAREER_OPTIONS');
  const e=makeEdition(x.edition), cycle=await createPlayerCycle(e,{seed:x.seed,constraints:x.constraints});
  return {simDate:dateFor(e,0),seed:cycle.seed,state:{edition:e,genesis:{seed:cycle.seed,constraints:x.constraints},cycle,journal:[]}};
}
// A single deterministic accepted transition; caller passes a verified snapshot.
// Command is captured before await. No externally supplied match data.
export async function transition(base,input){
  const b=snapshot(base),c=snapshot(input),{edition:e,cycle:s,journal}=b.state;
  ok(c.universeId===e.universeId&&c.expectedRevision===b.revision&&s.revision===b.revision,'CAREER_SCOPE');
  let next,events=[],resultRef=null;
  try{
    if(c.type==='TRAIN'&&exact(c.payload,['day','plans'])&&Array.isArray(c.payload.plans)){
      next=await applyTraining(s,e,makeTrainingWindow(s,e,c.payload.day,c.payload.plans));
    }else if(c.type==='PLAY'&&exact(c.payload,['fixtureId'])&&typeof c.payload.fixtureId==='string'){
      const p=preparePlayerFixture(s,e,c.payload.fixtureId);
      if(p.status!=='READY')return reject(p.reason);
      const result=await simulateMatch(p.match);
      if(result.status!=='COMPLETED')return reject('MATCH_INTERRUPTED');
      next=await applyPlayerMatch(s,e,p.match,result);events=result.events;resultRef=c.payload.fixtureId;
    }else if(c.type==='CLOSE_WEEK'&&exact(c.payload,['day','dispositions'])){
      next=await restDay(s,e,c.payload.day,c.payload.dispositions);
    }else return reject('INVALID_CAREER_COMMAND');
  }catch(error){if(businessErrors.has(error.message))return reject(error.message);throw error;}
  if(next.revision===s.revision)return reject('NO_DOMAIN_CHANGE');
  ok(next.revision===s.revision+1,'CAREER_REVISION');
  return {accepted:true,state:{edition:e,genesis:b.state.genesis,cycle:next,journal:[...journal,c]},simDate:dateFor(e,next.day),appendEvents:events,cursors:{commands:next.revision,fixtureEvents:b.log.length+events.length},resultRef};
}
function aggregates(e,s,log){
  const pins=Object.values(s.confirmed).map(x=>x.pinned);
  const rebuilt=reconstruct({fixtures:pins,results:[],table:{},exposureMs:{}},e.universeId,log);
  for(const p of Object.values(s.players))ok(p.matchMs===(rebuilt.exposureMs[p.playerId]??0),'CAREER_EXPOSURE');
  const table=e.clubs.map(c=>({teamId:c.teamId,name:c.name,...(rebuilt.table[c.teamId]??{played:0,points:0,pointsFor:0,pointsAgainst:0})}));
  table.sort((a,b)=>b.points-a.points||(b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst)||b.pointsFor-a.pointsFor||(a.teamId<b.teamId?-1:1));
  return {table,results:rebuilt.results.map(({fixtureId,resultRevision,score})=>({fixtureId,resultRevision,score}))};
}
// Verify accepted commands by replay from genesis (or an internally verified
// prefix). Rejected receipts carry no payload in the inherited envelope, so
// only their structure, chronology, and supported reason codes are verifiable.
export function createVerifier(){
  const cache=new Map();
  return async function verify(raw){
    const id=raw.universeId;
    const b=await verifyEnvelope(raw,MANIFEST,id),{state}=b;
    ok(exact(state,['edition','genesis','cycle','journal'])&&exact(state.genesis,['seed','constraints'])&&Array.isArray(state.journal),'CAREER_STATE');
    const e=validateEdition(state.edition);
    ok(e.universeId===id&&state.genesis.seed===b.seed&&state.cycle.catalogHash===await canonicalHash(e)&&state.cycle.catalogIdentity===canonicalJSON(e),'CAREER_CATALOG_PIN');
    ok(state.journal.length===b.revision&&state.cycle.revision===b.revision,'CAREER_REVISION');
    let rev=0,idx=0;
    for(const receipt of b.receipts){
      if(receipt.accepted){
        const c=state.journal[idx++],p=await prepareCommand(c);
        ok(c.universeId===id&&c.expectedRevision===rev&&c.commandId===receipt.commandId&&p.requestHash===receipt.requestHash&&receipt.newRevision===++rev&&receipt.resultRef===(c.type==='PLAY'?c.payload.fixtureId:null),'CAREER_RECEIPT');
      }else ok(receipt.newRevision===rev&&receipt.reasonCodes.length===1&&rejectionCodes.has(receipt.reasonCodes[0]),'CAREER_REJECTED_RECEIPT');
    }
    ok(rev===b.revision,'CAREER_RECEIPT_COUNT');
    const prior=cache.get(id);
    const usable=prior&&eq(prior.state.edition,e)&&eq(prior.state.genesis,state.genesis)&&prior.revision<=b.revision&&eq(prior.state.journal,state.journal.slice(0,prior.revision))&&eq(prior.log,b.log.slice(0,prior.log.length));
    let replay=usable?snapshot(prior):{revision:0,state:{edition:e,genesis:state.genesis,cycle:await createPlayerCycle(e,state.genesis),journal:[]},log:[]};
    for(const c of state.journal.slice(replay.revision)){
      const d=await transition(replay,c);
      ok(d.accepted,'CAREER_REPLAY_REJECTED');
      replay={revision:replay.revision+1,state:d.state,log:[...replay.log,...d.appendEvents]};
    }
    ok(eq(replay.state,state)&&eq(replay.log,b.log),'CAREER_REPLAY_MISMATCH');
    ok(b.simDate===dateFor(e,state.cycle.day)&&eq(b.cursors,b.revision?{commands:b.revision,fixtureEvents:b.log.length}:{}),'CAREER_CURSOR');
    const totals=aggregates(e,state.cycle,b.log);
    cache.set(id,snapshot(replay));
    return {envelope:b,totals};
  };
}
function model({envelope:b,totals}){
  const {edition:e,cycle:s}=b.state;
  return snapshot({universeId:b.universeId,revision:b.revision,simDate:b.simDate,day:s.day,week:Math.min(e.roundCount,Math.floor(s.day/7)+1),season:e.season,roundCount:e.roundCount,clubs:e.clubs.map(({clubId,teamId,name})=>({clubId,teamId,name})),players:playerReadModel(s),fixtures:e.fixtures.map(({fixtureId,homeTeamId,awayTeamId,round,localDate,localTime})=>({fixtureId,homeTeamId,awayTeamId,round,localDate,localTime,status:own(s.confirmed,fixtureId)?'COMPLETED':s.closedFixtures[fixtureId]?.status??'PENDING'})),byes:e.byes.map(({teamId,round,localDate})=>({teamId,round,localDate})),...totals});
}
const baseChanged=()=>Error('CAREER_BASE_CHANGED');
// Public API: local career store, narrow UI projection. The adapter remains
// private; test fault injection is separate from the command payload.
export async function openCareer(name,{signal}={}){
  const store=await openPersistence(name,MANIFEST,{signal}),verify=createVerifier();
  const checked=async id=>verify(await store.read(id));
  async function create(options){
    const initial=await createCareerInitial(options);
    return model(await verify(await store.create(initial.state.edition.universeId,initial)));
  }
  async function read(id){return model(await checked(id))}
  async function selection(id,fixtureId){
    const {envelope:b}=await checked(id),p=preparePlayerFixture(b.state.cycle,b.state.edition,fixtureId);
    if(p.status!=='READY')return snapshot({status:p.status,fixtureId,reason:p.reason,blocked:p.blocked});
    return snapshot({status:'READY',fixtureId,revision:b.revision,teams:p.match.input.teams.map(({teamId,starters,bench,plannedSubstitutions})=>({teamId,starters,bench,plannedSubstitutions}))});
  }
  async function execute(input,fault='NONE'){
    const prepared=await prepareCommand(input),c=prepared.command;
    for(let i=0;i<16;i++){
      const {envelope:b}=await checked(c.universeId),gate=classify(b,prepared);
      if(gate.kind!=='READY')return gate;
      const d=await transition(b,c),bytes=canonicalJSON(b);
      try{
        return await store.execute(c,(actual,command)=>{
          if(canonicalJSON(actual)!==bytes)throw baseChanged();
          ok(eq(command,c),'CAREER_COMMAND_CHANGED');
          return d;
        },fault);
      }catch(e){if(e.message!=='CAREER_BASE_CHANGED')throw e;}
    }
    throw Error('CAREER_RETRY_LIMIT');
  }
  return {create,read,selection,execute,close:()=>store.close()};
}
