import {canonicalHash,canonicalJSON} from '../deterministic.ts';
import {simulateMatch} from '../match/engine.mjs';
import {reconstruct} from '../integration/confirm.mjs';
import {validateEdition,requireThat as ok} from '../competition/catalog.mjs';
import {createPlayerCycle,makeTrainingWindow,applyTraining,preparePlayerFixture,applyPlayerMatch,restDay} from './cycle.mjs';
export async function simulatePlayerWeeks(edition,{weeks=12,seed='00112233445566778899aabbccddeeff',focus=['SCRUM','SKILLS']}={}){
 const e=validateEdition(edition);focus=JSON.parse(canonicalJSON(focus));ok(Array.isArray(focus)&&focus.length===2&&focus.every(x=>typeof x==='string'),'FOCUS');ok(Number.isInteger(weeks)&&weeks>=1&&weeks<=e.roundCount,'WEEKS');
 let s=await createPlayerCycle(e,{seed});const history=[],interruptions=[],weekly=[];
 for(let week=0;week<weeks;week++){
  const dispositions=[];
  for(const [i,d] of [1,3].entries()){
   const w=makeTrainingWindow(s,e,week*7+d,e.clubs.map(c=>({teamId:c.teamId,focus:focus[i],minutes:60})));
   s=await applyTraining(s,e,w);
  }
  for(const f of e.fixtures.filter(f=>f.round===week+1)){
   const p=preparePlayerFixture(s,e,f.fixtureId);
   if(p.status!=='READY'){const x={fixtureId:f.fixtureId,status:'BLOCKED',reason:p.reason};interruptions.push(x);dispositions.push(x);continue}
   const result=await simulateMatch(p.match);
   if(result.status!=='COMPLETED'){const x={fixtureId:f.fixtureId,status:'INTERRUPTED',reason:result.diagnostics.join(',')||'INTERRUPTED'};interruptions.push(x);dispositions.push(x);continue}
   s=await applyPlayerMatch(s,e,p.match,result);history.push({fixtureId:f.fixtureId,events:result.events,logHash:result.logHash});
  }
  s=await restDay(s,e,week*7+6,dispositions);
  weekly.push({week:week+1,revision:s.revision,confirmed:history.length,closedUnplayed:Object.keys(s.closedFixtures).length,byes:s.receipts['rest:'+(week*7+6)].summary.byes.length,trainingMinutes:Object.values(s.players).reduce((a,p)=>a+p.trainingMinutes,0)});
 }
 const fixtures=history.map(h=>s.confirmed[h.fixtureId].pinned),log=history.flatMap(h=>h.events);
 const rebuilt=reconstruct({fixtures,results:[],table:{},exposureMs:{}},s.universeId,log);
 for(const p of Object.values(s.players))ok(p.matchMs===(rebuilt.exposureMs[p.playerId]??0),'EXPOSURE_RECONSTRUCT_MISMATCH');
 return {state:s,history,interruptions,weekly,rebuilt,hash:await canonicalHash({state:s,weekly,hashes:history.map(h=>h.logHash)})};
}
