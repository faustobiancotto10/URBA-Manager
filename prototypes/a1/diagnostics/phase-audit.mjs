// Run from prototypes/a1 with node --experimental-strip-types diagnostics/phase-audit.mjs 4 2
import assert from 'node:assert/strict';
import {makeEdition,matchInput,TOP14_RATED} from '../competition/catalog.mjs';
import {seniorProjection} from '../players/rugby-profile.mjs';
import {TACTICS} from '../career/career.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {direction,progress} from '../match/spatial-laws.mjs';

const edition=makeEdition({mode:TOP14_RATED,universeId:'tactical-samples'});
export function scenario(i,tactic,version){
  const fixture=edition.fixtures[i*2],m=matchInput(edition,fixture.fixtureId,(704+i).toString(16).padStart(32,'0'));
  m.input.phaseModel=m.pins.phaseModel='rugby-spatial-v'+version;
  if(version===13)for(const snapshot of m.input.snapshots){
    const club=edition.clubs.find(c=>c.teamId===snapshot.teamId);
    snapshot.attributes=seniorProjection({...snapshot,origin:'SYNTHETIC_ADULT'},club.strength).attributes;
  }
  m.input.penaltyPlan={teamId:fixture.homeTeamId,choice:'AUTO'};
  Object.assign(m.tactics[fixture.homeTeamId],TACTICS[tactic]);
  return m;
}
export function measure(m,r,counts={}){
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  assert.equal(r.events.at(-1).type,'MATCH_END');
  const slots=new Map(m.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
  const inc=k=>counts[k]=(counts[k]??0)+1;
  let prevRuck=null,delivery=null;
  inc('games');
  for(const {type,teamId,period,payload:p,actorIds} of r.events){
    const sign=direction(teamId,m.pins.homeTeamId,period);
    if(type==='SUBSTITUTION')slots.set(p.inPlayerId,p.position);
    if(type==='RUCK'&&p.outcome==='RETAINED'){
      prevRuck=actorIds[0];
      if(p.pick)inc(slots.get(prevRuck)<=8?'pickForward':'pickBack');
      if(p.recycleMs)inc(p.recycleMs>4000?'slowBall':'quickBall');
    }
    if(type==='RECEPTION'&&p.receiverId===delivery?.targetId&&delivery.link)inc('caught'+delivery.link);
    delivery=type==='PASS'?p:null;
    if(type==='SKILL')inc(p.move);
    if(type==='CARRY'&&prevRuck===p.actorId&&progress(p.from.x,sign)>=95&&sign*p.metersDelta>.5)
      inc(slots.get(p.actorId)<=8?'closeForward':'closeBack');
    if(!['RUCK','PICKUP'].includes(type))prevRuck=null;
    if(['TACKLE','LINE_BREAK','SKILL','EVASION','OFFLOAD','CONVERSION_ATTEMPT'].includes(type))inc(type);
    if(type==='PASS'){
      inc(p.pattern);
      if(slots.get(p.actorId)<=8&&slots.get(p.targetId)<=8)inc('packPass');
      if(p.link)inc(p.link);
    }
    if(type==='KICK'&&p.intent==='FIFTY_OPTION')inc('aim5022');
    if(type==='KICK_TOUCH'&&p.fifty)inc('won5022');
    if(type==='TURNOVER'||type==='INFRINGEMENT')inc(p.reason);
    if(type==='PENALTY_DECISION')inc(p.choice);
    if(type==='SCORE'&&p.kind==='TRY')inc('tries');
  }
  return counts;
}
if(import.meta.url===new URL('file://'+process.argv[1]).href){
  const version=Number(process.argv[2]??4),n=Number(process.argv[3]??2),counts={};
  for(const tactic of ['territory','wide','balanced','carries'])for(let i=0;i<n;i++){
    const m=scenario(i,tactic,version),r=await simulateMatch(m);
    console.log(version,i,tactic,r.logHash,Object.values(r.score),r.diagnostics);
    measure(m,r,counts);
  }
  console.log(JSON.stringify(counts));
}
