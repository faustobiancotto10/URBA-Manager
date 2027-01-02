import {scheduled,nextCup} from '../competition/playoffs.mjs';
import {absence,morale} from '../club/community.mjs';
import {natural,roleProfile,adaptation,versatility,learn,coversFor} from './positions.mjs';
import {gymFactor} from '../club/business.mjs';
import {publicPlayer,seniorRatings} from './ratings.mjs';
import {motivation,matchCrowd,summaryLift} from '../club/support.mjs';
import {opposition,book,freshPractice} from '../match/strategy.mjs';
import {playerVariation,rugbyProfile,seniorProjection,matchPriorWeight} from './rugby-profile.mjs';
import {contactModel,variedModel,consolidated,identityModel,duelsModel,isTacticalModel} from '../match/spatial-laws.mjs';
import {canonicalHash,canonicalJSON,deriveStream} from '../deterministic.ts';
import {TOP14_SQUADS,squadBias,squads as initialRatings} from '../competition/top14-squads.mjs';
import {isRatedTop14,editionIdentity,validateEdition,buildMatch,pinned,freeze,fixtureDay,seasonDays,isTop14,requireThat as ok} from '../competition/catalog.mjs';
import {validateSportSelection} from '../sport-validation.mjs';
import {confirmFixture,initialState} from '../integration/confirm.mjs';

export const VERSION='synthetic-player-cycle-v2';
export const DOMAINS=Object.freeze(['CONTACT','RUNNING','MENTAL']);
const ATTRS=['carry','defense','passing','goalKicking','kicking','ruck'];
const RNG='xoshiro128ss-v1', round=x=>Math.round(x*10000)/10000;
const unit=x=>round(Math.max(0,Math.min(1,x))), skill=x=>round(Math.max(1,Math.min(20,x)));
const vector=(a=0,b=a,c=a)=>({CONTACT:a,RUNNING:b,MENTAL:c});
const equal=(a,b)=>canonicalJSON(a)===canonicalJSON(b), copy=x=>structuredClone(x);
// Capture canonical bytes before first await; only reuse a recursively frozen
// state (after validating canonical JSON), so replay can preserve identity safely.
const capture=x=>freeze(JSON.parse(canonicalJSON(x)));
const deepFrozen=x=>!x||typeof x!=='object'||(Object.isFrozen(x)&&Object.values(x).every(deepFrozen));
function captureState(s){const c=canonicalJSON(s);return deepFrozen(s)?s:freeze(JSON.parse(c))}
const own=(x,k)=>Object.hasOwn(x,k), integer=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
const values=s=>Object.values(s.players);
const config=freeze({
 SCRUM:{targets:['carry','ruck'],load:vector(.85,.35,.45),group:'FORWARDS'},
 SKILLS:{targets:['passing','kicking','goalKicking'],load:vector(.12,.45,.60),group:'BACKS'},
 DEFENSE:{targets:['defense','ruck'],load:vector(.65,.55,.55),group:'ALL'},
 RECOVERY:{targets:[],load:vector(0,0,0),group:'ALL'}
});
const blockDays=(job)=>job==='STUDENT'?[1]:job==='WORKER'?[3]:[];

const windowDate=(edition,day)=>{const t=new Date(edition.startDate+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+day-5);return t.toISOString().slice(0,10)};
const group=(p,g)=>g==='ALL'||(g==='FORWARDS'&&p.position<=8)||(g==='BACKS'&&p.position>=9);
const scope=(s,e)=>{
 ok(s.version===VERSION&&s.universeId===e.universeId&&s.editionId===e.editionId&&s.stageId===e.stageId&&s.catalogVersion===e.catalogVersion,'PLAYER_SCOPE');
 ok(s.catalogIdentity===editionIdentity(e)&&typeof s.catalogHash==='string'&&/^[0-9a-f]{64}$/.test(s.catalogHash),'PLAYER_CATALOG_PIN');
 ok(values(s).length===e.clubs.length*23,'PLAYER_CATALOG');
};
const fixturePin=(s,e,f)=>({catalogHash:s.catalogHash,universeId:e.universeId,editionId:e.editionId,stageId:f.stageId??e.stageId,fixtureId:f.fixtureId,windowId:f.fixtureId+'-window',localDate:f.localDate,localTime:f.localTime,timezone:f.timezone,scheduleRevision:f.scheduleRevision,resultRevision:f.resultRevision,round:f.round});
const unresolvedBefore=(s,e,day)=>e.fixtures.filter(f=>fixtureDay(e,f)<day&&!own(s.confirmed,f.fixtureId)&&!own(s.closedFixtures,f.fixtureId)&&!own(s.rivalResults??{},f.fixtureId));
const receiptKey=(kind,id)=>kind+':'+id;
function prior(s,key,digest){const p=s.receipts[key];if(!p)return null;ok(p.requestHash===digest,'PLAYER_IDEMPOTENCY_CONFLICT');return p}
export function advance(s,day,e,projection=false){
 ok(integer(day,0,366)&&day>=s.day,'PLAYER_CLOCK');
 ok(unresolvedBefore(s,e,day).length===0,'PENDING_FIXTURES');
 for(const matchDay of seasonDays(e)){
  const previous=matchDay+1;
  if(previous<day)ok(own(s.receipts,'rest:'+previous),'PENDING_WEEK_CLOSURE');
 }
 // Projections only read non-player data. Mutating transitions can share
 // immutable past records but must own every collection they append to.
 const n=projection?{...s,players:copy(s.players)}:Object.isFrozen(s)&&deepFrozen(s)?
  {...s,players:copy(s.players),receipts:{...s.receipts},confirmed:{...s.confirmed},
   closedFixtures:{...s.closedFixtures},...(s.rivalResults?{rivalResults:{...s.rivalResults}}:{})}:copy(s);
 const elapsed=day-s.day;n.day=day;
 if(elapsed)for(const p of values(n)){
  if(p.injury?.until<=day)delete p.injury;
  for(const d of DOMAINS){p.fatigue[d]=unit(p.fatigue[d]*Math.pow(d==='CONTACT'?.72:d==='RUNNING'?.62:.58,elapsed));p.fitness[d]=unit(p.fitness[d]-(.0008*elapsed))}
 }
 return n;
}
function complete(n,key,digest,summary){n.revision++;n.receipts[key]={requestHash:digest,revision:n.revision,summary};return freeze(n)}
export async function createPlayerCycle(edition,{seed='00112233445566778899aabbccddeeff',constraints=[]}={}){
 const e=validateEdition(edition);ok(typeof seed==='string'&&/^[0-9a-f]{32}$/.test(seed),'PLAYER_SEED');
 constraints=capture(constraints);ok(Array.isArray(constraints),'LIFE_CONSTRAINTS');
 const catalogIdentity=editionIdentity(e),catalogHash=await canonicalHash(e),players={};
 for(const c of e.clubs)for(const [i,p] of c.players.entries()){
  const rng=await deriveStream(seed,RNG,e.universeId,'players',p.playerId,e.editionId,'initial-v1');
  const potential=Object.fromEntries(ATTRS.map(k=>[k,skill(p.attributes[k]+1+4*rng()/4294967296)]));
  const job=i%5===0?'STUDENT':i%7===0?'WORKER':'FLEXIBLE';
  players[p.playerId]={playerId:p.playerId,teamId:c.teamId,origin:'SYNTHETIC_ADULT',age:19+i%12,position:p.position,
   familiarity:unit(.75+.2*rng()/4294967296),frontRowEligibility:p.position<=3?[p.position]:[],
   attributes:{...p.attributes},potential,job,blockedTrainingDays:blockDays(job),fatigue:vector(),fitness:vector(.65),
   trainingMinutes:0,matchMs:0,attendedSessions:0};
 }
 const seen=new Set();
 for(const x of constraints){ok(exact(x,['playerId','day','kind','allowedMinutes'])&&own(players,x.playerId)&&integer(x.day,0,366)&&['WORK','STUDY'].includes(x.kind)&&integer(x.allowedMinutes,0,100),'LIFE_CONSTRAINT');const k=x.playerId+':'+x.day;ok(!seen.has(k),'DUPLICATE_LIFE_CONSTRAINT');seen.add(k)}
 return freeze({...(isTop14(e)?{rivalResults:{}}:{}),version:VERSION,universeId:e.universeId,editionId:e.editionId,stageId:e.stageId,catalogVersion:e.catalogVersion,catalogIdentity,catalogHash,seed,day:0,revision:0,players,constraints,receipts:{},confirmed:{},closedFixtures:{}});
}
function constraint(s,p,day){return s.constraints.find(x=>x.playerId===p.playerId&&x.day===day)}
export function trainingCap(s,p,day){
 if(p.injury?.until>day)return 0;
 const l=s.life,h=l?.people[p.playerId],x=constraint(s,p,day);
 if(h&&absence(s.seed,l.tier,p.playerId,l.week,day,h))return 0;
 if(x)return x.allowedMinutes;
 if(l?.growthFrom&&p.job==='STUDENT')return 100;
 // A standing timetable conflict predates the attendance model.
 return p.blockedTrainingDays.includes(day%7)&&!(h&&h.plan>=l.week)?0:100;
}
function availability(s,p,day){
 if(p.injury?.until>day)return {availability:'UNAVAILABLE',allowedMinutes:0,reasonCodes:['INJURY']};
 const x=constraint(s,p,day);const cap=x?x.allowedMinutes:100;
 return {availability:cap===0?'UNAVAILABLE':cap<100?'PARTIAL':'AVAILABLE',allowedMinutes:cap,reasonCodes:x?[x.kind]:[]};
}
export function makeTrainingWindow(s,edition,day,plans){
 const e=validateEdition(edition);scope(s,e);ok(Array.isArray(plans),'TRAINING_PLAN');
 const sessions=plans.map(x=>({...x})).sort((a,b)=>a.teamId<b.teamId?-1:a.teamId>b.teamId?1:0);
 const attendance=[];
 for(const session of sessions){
  ok(own(config,session.focus),'TRAINING_FOCUS');
  for(const p of values(s).filter(p=>p.teamId===session.teamId&&group(p,config[session.focus].group))){
   const actualMinutes=Math.min(session.minutes,trainingCap(s,p,day));
   attendance.push({playerId:p.playerId,actualMinutes});
  }
 }
 return freeze({universeId:s.universeId,editionId:s.editionId,stageId:s.stageId,catalogHash:s.catalogHash,day,windowId:'training-'+day,sessions,attendance});
}
export async function applyTraining(s,edition,w){
 s=captureState(s);w=capture(w);const e=validateEdition(edition);scope(s,e);
 ok(exact(w,['universeId','editionId','stageId','catalogHash','day','windowId','sessions','attendance'])&&w.universeId===s.universeId&&w.editionId===s.editionId&&w.stageId===s.stageId&&w.catalogHash===s.catalogHash&&integer(w.day,0,seasonDays(e).at(-1)+1)&&seasonDays(e).some(day=>w.day===day-4||w.day===day-2)&&w.windowId==='training-'+w.day,'TRAINING_SCOPE');
 const key=receiptKey('training',w.windowId),digest=await canonicalHash(w);if(prior(s,key,digest))return s;
 ok(Array.isArray(w.sessions)&&w.sessions.length>0&&Array.isArray(w.attendance),'TRAINING_PLAN');
 const teams=new Set(),expected=new Map();
 for(const x of w.sessions){
  ok(exact(x,['teamId','focus','minutes'])&&e.clubs.some(c=>c.teamId===x.teamId)&&!teams.has(x.teamId)&&own(config,x.focus)&&integer(x.minutes,1,100),'TRAINING_SESSION');teams.add(x.teamId);
  for(const p of values(s).filter(p=>p.teamId===x.teamId&&group(p,config[x.focus].group)))expected.set(p.playerId,x);
 }
 const attendance=new Map();
 for(const a of w.attendance){const x=expected.get(a?.playerId);ok(exact(a,['playerId','actualMinutes'])&&x&&!attendance.has(a.playerId)&&integer(a.actualMinutes,0,Math.min(x.minutes,trainingCap(s,s.players[a.playerId],w.day))),'TRAINING_ATTENDANCE');attendance.set(a.playerId,a.actualMinutes)}
 ok(attendance.size===expected.size,'MISSING_ATTENDANCE');
 const n=advance(s,w.day,e);let minutes=0,gains=0,absent=0;
 for(const [id,x] of expected){
  const p=n.players[id],m=attendance.get(id);if(m===0){absent++;continue}
  const c=config[x.focus],rng=await deriveStream(s.seed,RNG,s.universeId,'players',id,w.windowId,'learning-v1');
  const tired=DOMAINS.reduce((a,d)=>a+p.fatigue[d],0)/3;
  for(const d of DOMAINS){
   if(x.focus==='RECOVERY'){p.fatigue[d]=unit(p.fatigue[d]*(1-.3*m/100));continue}
   const load=c.load[d]*m/100;p.fatigue[d]=unit(p.fatigue[d]+.30*load);p.fitness[d]=unit(p.fitness[d]+.007*load*gymFactor(s.finances,p.teamId));
  }
  for(const k of c.targets){
   const u=rng()/4294967296,headroom=Math.max(0,p.potential[k]-p.attributes[k]);
   const delta=u<.22?0:Math.min(headroom,.045*m/100*(1-tired*.7)*(.3+u)*headroom/5);
   const next=skill(p.attributes[k]+delta);gains+=next-p.attributes[k];p.attributes[k]=next;
  }
  if(p.practiceSlot&&x.focus!=='RECOVERY'){
   const relevant=x.focus==='DEFENSE'||(p.practiceSlot<=8?x.focus==='SCRUM':x.focus==='SKILLS');
   if(relevant)learn(p,p.practiceSlot,m*(.3+clubEffect(n,p.teamId)*.05));
  }
  p.trainingMinutes+=m;p.attendedSessions++;minutes+=m;
 }
 return complete(n,key,digest,{minutes,absent,attributeGain:round(gains)});
}
// Explicit closure: a scheduled fixture must be confirmed or closed without result.
// P0 no rescheduling: deferred/interrupted/blocked fixtures remain visibly unplayed.
export async function restDay(s,edition,day,dispositions=[]){
 s=captureState(s);dispositions=capture(dispositions);const e=validateEdition(edition);scope(s,e);
 const roundNumber=seasonDays(e).indexOf(day-1)+1;
 ok(integer(day,0,366)&&roundNumber>0,'REST_WINDOW');
 ok(Array.isArray(dispositions),'FIXTURE_DISPOSITIONS');
 const key=receiptKey('rest',String(day)),digest=await canonicalHash({universeId:s.universeId,editionId:s.editionId,stageId:s.stageId,catalogHash:s.catalogHash,day,dispositions});
 if(prior(s,key,digest))return s;
 const pending=unresolvedBefore(s,e,day),n={...s,closedFixtures:{...s.closedFixtures}},seen=new Set();
 for(const x of dispositions){
  ok(exact(x,['fixtureId','status','reason'])&&['BLOCKED','INTERRUPTED','NOT_PLAYED'].includes(x.status)&&typeof x.reason==='string'&&x.reason.trim().length>0&&x.reason.length<=500&&!seen.has(x.fixtureId),'FIXTURE_DISPOSITION');
  const f=pending.find(f=>f.fixtureId===x.fixtureId);
  ok(f&&fixtureDay(e,f)===day-1,'FIXTURE_DISPOSITION_SCOPE');seen.add(x.fixtureId);
  n.closedFixtures[x.fixtureId]={...x,day,pin:fixturePin(s,e,f)};
 }
 ok(pending.every(f=>seen.has(f.fixtureId)),'PENDING_FIXTURES');
 const byes=e.byes.filter(b=>b.round===roundNumber).map(b=>({teamId:b.teamId,localDate:b.localDate,status:'BYE'}));
 return complete(advance(n,day,e),key,digest,{day,round:roundNumber,closed:dispositions,byes});
}
export function teamTrainingAvailability(s,edition,teamId){
 const nextMatch=seasonDays(edition).find(day=>day+1>s.day);
 if(!teamId||nextMatch===undefined)return [];
 const roster=values(s).filter(player=>player.teamId===teamId);
 return [nextMatch-4,nextMatch-2].filter(day=>day>s.day).map(day=>({
  day, players:roster.map(player=>{
   const allowedMinutes=trainingCap(s,player,day);
   const reason=player.injury?.until>day?'INJURY':s.life&&s.life.people[player.playerId]?.rest===s.life.week?'REST':constraint(s,player,day)?.kind??(allowedMinutes===0&&player.job==='STUDENT'?'STUDY':allowedMinutes===0?'WORK':null);
   return {playerId:player.playerId,position:player.position,allowedMinutes,reason};
  })
 }));
}
// Rival fixtures use short results to keep 26-date saves small. The managed
// fixture still runs through the full event engine and validates its minutes.
export async function playRivalRound(s,edition,round,managedTeamId){
 const e=validateEdition(edition);
 scope(s,e);
 const day=seasonDays(e)[round-1];
 ok(isTop14(e)&&day!==undefined,'RIVAL_ROUND');
 const fixtures=e.fixtures.filter(f=>f.round===round&&
  f.homeTeamId!==managedTeamId&&f.awayTeamId!==managedTeamId&&
  !own(s.rivalResults,f.fixtureId)&&!own(s.closedFixtures,f.fixtureId));
 ok(fixtures.length>0,'RIVAL_ROUND');
 const next=advance(s,day,e);
 Object.assign(next.rivalResults,await summaryResults(s,fixtures,day,false));
 const digest=await canonicalHash({round,managedTeamId});
 return complete(next,'rivals:'+round,digest,{round,count:fixtures.length});
}

// The preview and the final write use the same immutable pre-match snapshot.
// A fresh clock stream assigns each scoring opportunity to a half without
// changing any random draw in the existing results stream.
export async function simultaneous(s,e,match){
 const fixtures=e.fixtures.filter(f=>f.fixtureId!==match.fixtureId&&f.round===match.round&&
   f.localDate===match.localDate&&f.localTime===match.localTime&&
   !own(s.rivalResults,f.fixtureId)&&!own(s.confirmed,f.fixtureId)&&!own(s.closedFixtures,f.fixtureId));
 return summaryResults(s,fixtures,fixtureDay(e,match),true);
}
async function summaryResults(s,fixtures,day,split){
 const results={},squads=new Map();
 for(const p of values(s)){
  if(!squads.has(p.teamId))squads.set(p.teamId,[]);
  squads.get(p.teamId).push(p);
 }
 for(const f of fixtures){
  const random=await deriveStream(s.seed,RNG,s.universeId,'top14',f.fixtureId,'regular','rivals-v1');
  const roll=()=>random()/4294967296;
  const teams=[f.homeTeamId,f.awayTeamId];
  const tries={},score={},half={},halfTries={},actions=[];
  const timing=split?await deriveStream(s.seed,RNG,s.universeId,'top14',f.fixtureId,'regular','halves-v1'):null;
  for(const [index,id] of teams.entries()){
   const squad=squads.get(id).filter(p=>!(p.injury?.until>day));
   const attack=squad.reduce((sum,p)=>{const a=effective(p,0,morale(s,p.playerId));return sum+a.carry+a.passing},0)/(squad.length*2);
   const lift=summaryLift(s.finances,id,index===0);
   const opportunity=Math.max(.16,Math.min(.55,.34+(attack+clubEffect(s,id)-12)*.037+lift));
   let scored=0,total=0,first=0,early=0;
   const add=points=>{
    total+=points;
    const before=timing&&timing()<2147483648;
    if(before){first+=points;if(points>=5)early++}
    if(s.life?.formatFrom){
     const minute=(timing&&!before?41:1)+playerVariation(f.fixtureId+'|'+id+'|'+total+'|time')%(timing?40:80);
     actions.push({teamId:id,minute,kind:points===3?'PENALTY_GOAL':'TRY',points:points===3?3:5});
     if(points===7)actions.push({teamId:id,minute,kind:'CONVERSION',points:2});
    }
   };
   for(let i=0;i<11;i++)if(roll()<opportunity){scored++;add(roll()<.68?7:5)}
   for(let i=0;i<5;i++)if(roll()<.29)add(3);
   tries[id]=scored;score[id]=total;half[id]=first;halfTries[id]=early;
  }
  const crowd=matchCrowd(s.finances,f);
  results[f.fixtureId]={...(split?{half}:{}),...(s.life?.formatFrom?{halfTries,actions:actions.sort((a,b)=>a.minute-b.minute)}:{}),...(crowd?{crowd}:{}),fixtureId:f.fixtureId,resultRevision:f.resultRevision,tries,score,detail:'SUMMARY'};
 }
 return results;
}

// Explicit projection: no potential, RNG seed, private profile or raw state.
export function playerReadModel(s){
 const players=values(s).map(roleProfile).map(p=>publicPlayer({versatility:versatility(p),positionXP:{...p.positionXP},playerId:p.playerId,teamId:p.teamId,position:p.position,age:p.age,origin:p.origin,
  attributes:Object.fromEntries(ATTRS.map(k=>[k,p.attributes[k]])),fitness:{...p.fitness},fatigue:{...p.fatigue},
  ...(p.injury?{injury:{...p.injury,remaining:p.injury.until-s.day}}:{}),rugby:rugbyProfile(p),availability:availability(s,p,s.day),trainingMinutes:p.trainingMinutes,matchMinutes:p.matchMs/60000}));
 return freeze(isTop14(s)?seniorRatings(players,s.finances?.clubs??initialRatings,s.life?.people):players);
}
// Apply only the change from the starting rating, never stack permanent
// bonuses on players or overwrite training progress.
function clubEffect(s,id){
 const club=s.finances?.clubs?.[id];
 return club?(club.overall-initialRatings[id].overall)*.1:0;
}
function effective(p,bonus=0,energy=0){
 const f=p.fatigue,fit=p.fitness,weight={carry:[.55,.35,.10],defense:[.5,.4,.1],ruck:[.65,.25,.1],passing:[.1,.2,.7],kicking:[.1,.45,.45],goalKicking:[.05,.25,.7]};
 return Object.fromEntries(ATTRS.map(k=>{const w=weight[k],t=DOMAINS.reduce((a,d,i)=>a+w[i]*f[d],0),v=DOMAINS.reduce((a,d,i)=>a+w[i]*fit[d],0);return [k,skill((p.attributes[k]+bonus+(['carry','defense','passing','ruck'].includes(k)?energy:0))*(1-.30*t+.08*(v-.65))*(.90+.10*p.familiarity))]}));
}
// Pure adapter. Existing catalog has precisely 23 players: fail closed for a missing roster member.
function selectedRoster(players, selection,modern,free) {
 if (!selection) return null;
 const {starters, bench} = selection;
 if(modern&&own(selection,'minutes')){
  ok(Array.isArray(selection.minutes)&&selection.minutes.length===players.length-15&&
    selection.minutes.every(x=>Number.isInteger(x)&&x>=0&&x<=79),'MANAGER_LINEUP');
 }
 ok((exact(selection,['starters','bench'])||modern&&exact(selection,['starters','bench','minutes']))&&Array.isArray(starters)&&starters.length===15&&Array.isArray(bench)&&bench.length===players.length-15,'MANAGER_LINEUP');
 const ids = [...starters,...bench];
 ok(new Set(ids).size===players.length&&players.every(p=>ids.includes(p.playerId)),'MANAGER_LINEUP');
 const byId = new Map(players.map(p=>[p.playerId,p]));
 ok(free||starters.every((id,i)=>byId.get(id).position===i+1),'MANAGER_POSITION');
 return {starters,bench,minutes:selection.minutes};
}

// Independent of match RNG and coaching changes. An earlier substitution
// cancels the risk. Only an actual, validated exit can create an absence.
function medicalChange(state,fixture,team,changes){
 const roll=key=>{
  let h=2166136261;
  for(const c of [state.seed,state.universeId,state.editionId,fixture.fixtureId,team.teamId,key].join('/'))
   h=Math.imul(h^c.charCodeAt(0),16777619);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
 };
 const cover=team.bench.slice().sort((a,b)=>a.eligiblePositions[0]-b.eligiblePositions[0]);
 if(!cover.length)return;
 const reserve=cover[Math.floor(roll('slot')*cover.length)];
 const id=team.starters[reserve.eligiblePositions[0]-1].playerId;
 const p=state.players[id];
 if(roll('risk')>=.085+.08*p.fatigue.CONTACT+.06*p.fatigue.RUNNING)return;
 const minute=10+Math.floor(roll('time')*58);
 const prior=changes.find(c=>c.outPlayerId===id);
 if(prior&&(prior.period-1)*40+prior.notBeforeClockMs/60000<=minute)return;
 const severity=roll('severity'),span=roll('days');
 const [kind,days]=severity<.45?['Golpe',1]:severity<.78?['Contractura',3+Math.floor(span*4)]:
  severity<.96?['Desgarro',14+Math.floor(span*22)]:['Lesión ligamentaria',60+Math.floor(span*61)];
 const change={outPlayerId:id,inPlayerId:reserve.playerId,period:minute<40?1:2,notBeforeClockMs:minute%40*60000,
  injury:{kind,days},priorMinute:prior?(prior.period-1)*40+prior.notBeforeClockMs/60000:0};
 if(prior)changes.splice(changes.indexOf(prior),1);
 changes.push(change);
}

function assignment(input,p){
 const team=input.teams.find(t=>t.teamId===p.teamId);
 return team.starters.find(x=>x.playerId===p.playerId)?.position??
   team.bench.find(x=>x.playerId===p.playerId)?.eligiblePositions[0]??natural(p);
}

export function preparePlayerFixture(s,edition,fixtureId,manager){
 const e=validateEdition(edition);scope(s,e);const f=scheduled(s,e,fixtureId);ok(f&&(!f.stage||nextCup(s.cup)?.fixtureId===fixtureId),'UNKNOWN_FIXTURE');
 ok(!own(s.confirmed,fixtureId)&&!own(s.rivalResults??{},fixtureId),'FIXTURE_ALREADY_APPLIED');ok(!own(s.closedFixtures,fixtureId),'FIXTURE_CLOSED_UNPLAYED');
 const n=advance(s,fixtureDay(e,f),e,true),m=buildMatch(f.stage?{...e,fixtures:[f]}:e,fixtureId,s.seed),rev=s.revision+1,blocked=[];
 const pin=fixturePin(s,e,f);m.input.catalogPin=pin;m.pins.catalogPin={...pin};
 if(manager?.phaseModel){
  m.input.phaseModel=manager.phaseModel;m.pins.phaseModel=manager.phaseModel;
  m.input.penaltyPlan={teamId:manager.teamId,choice:manager.penalty};
  if(identityModel(manager.phaseModel)&&manager.selection&&own(manager.selection,'launcher')){
   const {launcher,...selection}=manager.selection;
   if(consolidated(manager.phaseModel)&&(own(selection,'captain')||own(selection,'vice'))){
    const {captain,vice,starters}=selection;
    ok(Array.isArray(starters)&&captain!==vice&&starters.includes(captain)&&starters.includes(vice),'MANAGER_LINEUP');
    m.input.leaders={teamId:manager.teamId,captain,vice};
    delete selection.captain;delete selection.vice;
   }
   ok([10,12,13,15].includes(launcher),'MANAGER_LINEUP');
   m.input.launcher={teamId:manager.teamId,slot:launcher};
   manager={...manager,selection};
  }
  if(manager.redCardMode==='RED_20_MIN')m.input.redCardMode='RED_20_MIN';
 }
 const varied=variedModel(manager?.phaseModel),free=contactModel(manager?.phaseModel);
 const seniorId=id=>n.academy?.seniorSlots[id]??id;
 for(const team of m.input.teams){
  const c=e.clubs.find(x=>x.teamId===team.teamId);
  const ps=c.players.map(slot=>{
   const id=seniorId(slot.playerId),p=n.players[id];
   ok(p?.teamId===team.teamId&&p.position===slot.position&&p.origin===(id===slot.playerId?'SYNTHETIC_ADULT':'ACADEMY_GRADUATE'),'PLAYER_CATALOG');
   const a=availability(n,p,n.day);
   if(p.injury)(team.medicalAbsences??=[]).push(id);
   else if(a.allowedMinutes===0)blocked.push({playerId:p.playerId,reasonCodes:a.reasonCodes});
   return free?roleProfile(p):p;
  }).filter(p=>!p.injury);
  const manual=team.teamId===manager?.teamId?selectedRoster(ps,manager.selection,duelsModel(manager.phaseModel),free):null;
  const custom=free&&manual;
  const cover=custom?coversFor(manual.bench.map(id=>ps.find(p=>p.playerId===id))):null;
  if (team.teamId===manager?.teamId&&manager.tactics) m.tactics[team.teamId]={...manager.tactics};
  if(blocked.length)continue;
  // For the three front-row positions and other duplicate positions use the fitter
  // eligible player if fully available; schedule the partial player only when feasible.
  const starters=[],bench=[],changes=[];
  const submitted=e.catalogVersion===TOP14_SQUADS&&e.season===2027&&f.round===1;
  for(let pos=1;pos<=15;pos++){
   const candidates=custom?ps.filter(p=>manual.starters[pos-1]===p.playerId||cover.get(p.playerId)===pos):ps.filter(p=>p.position===pos&&(pos>3||p.frontRowEligibility.includes(pos)));
   ok(candidates.length>0,'POSITION_OR_FRONT_ROW_SHORTFALL');
   candidates.sort((a,b)=>availability(n,b,n.day).allowedMinutes-availability(n,a,n.day).allowedMinutes||
    (submitted?ps.indexOf(a)-ps.indexOf(b):0)||
    (effective(b).carry+effective(b).defense)-(effective(a).carry+effective(a).defense)|| (a.playerId<b.playerId?-1:1));
   const a=manual?candidates.find(p=>p.playerId===manual.starters[pos-1]):candidates[0];
   const b=candidates.find(p=>p.playerId!==a.playerId);
   const cap=availability(n,a,n.day).allowedMinutes;
   starters.push({playerId:a.playerId,position:pos});
   if(b){
    bench.push({playerId:b.playerId,eligiblePositions:[pos]});
    const bc=availability(n,b,n.day).allowedMinutes;
    // Start fully available when possible. Use bench at 20min for prop 1
    // only if both allow that interval; otherwise choose a conservative lower bound.
    const modern=duelsModel(manager?.phaseModel);
    const requested=manual?.minutes?.[manual.bench.indexOf(b.playerId)];
    const automatic=modern&&requested===undefined&&(pos<=5||a.fatigue.RUNNING>.22||a.fatigue.CONTACT>.24||effective(b).carry>effective(a).carry);
    if(cap<80||(modern?requested>0||automatic:pos===1)){
     const target=requested||((pos<=3?50:60)+pos%3*5);
     const at=modern&&cap>=80?Math.max(target,80-bc):Math.max(20,80-bc);
     if(at<=cap&&at<80&&bc>=80-at){
      changes.push({outPlayerId:a.playerId,inPlayerId:b.playerId,period:at<40?1:2,notBeforeClockMs:(at%40)*60000});
     }
    }
   }
  }
  ok(bench.length===ps.length-15,'ROSTER_OR_FRONT_ROW_SHORTFALL');
  if(manual)bench.sort((a,b)=>manual.bench.indexOf(a.playerId)-manual.bench.indexOf(b.playerId));
  else if(e.catalogVersion===TOP14_SQUADS){
   const slots=ps.map(p=>p.playerId);
   bench.sort((a,b)=>slots.indexOf(a.playerId)-slots.indexOf(b.playerId));
  }
  team.starters=starters;team.bench=bench;
  if(manager?.medical===1&&isTop14(e)&&consolidated(manager.phaseModel))medicalChange(n,f,team,changes);
  team.plannedSubstitutions=changes.sort((a,b)=>a.period-b.period||a.notBeforeClockMs-b.notBeforeClockMs||(a.outPlayerId<b.outPlayerId?-1:1));
  team.selectionRevision=rev;m.pins.selectionRevisions[team.teamId]=rev;
 }
 if(blocked.length)return freeze({status:'BLOCKED',fixtureId,reason:'ROSTER_UNAVAILABLE',blocked});
 for(const x of m.input.snapshots){
  const id=seniorId(x.playerId);
  if(id!==x.playerId){delete m.pins.snapshotRevisions[x.playerId];x.playerId=id;}
  const p=free?roleProfile(n.players[id]):n.players[id],a=availability(n,p,n.day);
  const projected=consolidated(manager?.phaseModel)&&isRatedTop14(e)?
    seniorProjection(p,e.catalogVersion===TOP14_SQUADS?squadBias(p.teamId,p.position):e.clubs.find(c=>c.teamId===p.teamId).strength,varied?matchPriorWeight:undefined):p;
  if(isTacticalModel(manager?.phaseModel))x.rugby=rugbyProfile(projected,varied);
  const energy=morale(s,id)+motivation(s.finances,p.teamId,!f.neutral&&p.teamId===f.homeTeamId);
  Object.assign(x,{snapshotRevision:rev,attributes:effective(projected,clubEffect(s,p.teamId),energy),baseAttributes:undefined,fitness:{...p.fitness},fatigueByDomain:{...p.fatigue},positionFamiliarity:p.familiarity,asOf:windowDate(e,n.day),...a,frontRowEligibility:[...p.frontRowEligibility]});
  if(free){
   const slot=assignment(m.input,p);
   x.eligiblePositions=[...new Set([natural(p),slot,...p.frontRowEligibility])];
   if(slot!==natural(p)){
    const {factor}=adaptation(p,slot);
    for(const k of ATTRS)x.attributes[k]=skill(1+(x.attributes[k]-1)*factor);
    x.positionFamiliarity=unit(x.positionFamiliarity*factor);
   }
  }
  delete x.baseAttributes;m.pins.snapshotRevisions[x.playerId]=rev;
 }
 // In a live match without a saved playbook, start with the selected
 // preset on the opening whistle so a later shout cannot change the past.
 let coach=s.coach;
 if(!coach&&manager?.sideline){
   const b=book();
   b.active=manager.sideline-1;
   if(b.active===3){b.active=0;b.plans[0].carry=2;b.plans[0].width=0}
   coach={book:b,practice:freshPractice()};
 }
 if(coach&&consolidated(manager?.phaseModel)){
  m.coaching=[m.pins.homeTeamId,m.pins.awayTeamId].map(id=>id===manager.teamId?
   {...coach,changes:manager.changes??[],...([3,4,5].includes(manager.execution)?{execution:manager.execution}:{})}:
   {...opposition(m.tactics[id],Object.values(n.players).filter(p=>p.teamId===id),f.round),
     ...(coach.book.library?{scouting:m.tactics[id].defensivePressure>.5?40:60}:{})});
 }
 const v=validateSportSelection(m.input,m.pins);
 if(v.nominalShortfalls.length)return freeze({status:'BLOCKED',fixtureId,reason:'MINUTES_SHORTFALL',blocked:v.nominalShortfalls});
 return freeze({status:'READY',match:m,day:n.day});
}
// Exposures are derived from validated log/confirmation. Counts below are
// synthetic proxies, not GPS or clinical estimates; no duplicate local fatigue.
function exposures(result,confirmed){
 const out={};
 for(const [id,ms] of Object.entries(confirmed.exposureMs))out[id]={ms,contactActions:0,runningActions:0};
 for(const event of result.events)for(const id of new Set(event.actorIds)){
  if(!own(out,id))continue;
  if(['TACKLE','RUCK','SCRUM','CARRY'].includes(event.type))out[id].contactActions++;
  if(['PASS','KICK','BOX_KICK','HIGH_BALL','CARRY','RESTART'].includes(event.type))out[id].runningActions++;
 }
 return out;
}
export async function applyPlayerMatch(s,edition,match,result,manager){
 s=captureState(s);match=capture(match);result=capture(result);const e=validateEdition(edition);scope(s,e);
 ok(match?.input?.universeId===s.universeId&&result?.universeId===s.universeId&&result.fixtureId===match.input.fixtureId&&result.resultRevision===match.resultRevision,'MATCH_EXPOSURE_SCOPE');
 const fixtureId=match.input.fixtureId,key=receiptKey('match',fixtureId),digest=await canonicalHash({match,result});
 if(prior(s,key,digest))return s;
 ok(result.status==='COMPLETED','MATCH_NOT_CONFIRMED');
 const prepared=preparePlayerFixture(s,e,fixtureId,manager);ok(prepared.status==='READY'&&equal(prepared.match,match),'MATCH_PINS_MISMATCH');
 ok(result.logHash===await canonicalHash(result.events)&&result.inputHash===await canonicalHash(match),'MATCH_HASH_MISMATCH');
 ok(result.engineVersion===match.engineVersion&&result.rngVersion===match.rngVersion,'MATCH_VERSION_MISMATCH');
 const env={universeId:s.universeId,state:initialState(s.universeId,[pinned(match)]),simDate:windowDate(e,prepared.day),eventCursor:0,log:[],cursors:{}};
 const d=confirmFixture(env,{universeId:s.universeId,commandId:'confirm-'+fixtureId,expectedRevision:0,type:'CONFIRM_FIXTURE',payload:{fixtureId,resultRevision:match.resultRevision,log:result.events}});
 ok(d.accepted,'MATCH_CONFIRM_REJECTED');
 const confirmed=d.state.results[0],ms=confirmed.exposureMs;
 ok(equal(confirmed.score,result.score)&&equal(Object.fromEntries(Object.entries(ms).map(([id,v])=>[id,v/60000])),result.minutesPlayed),'MATCH_EXPOSURE_MISMATCH');
 const exp=exposures(result,confirmed),n=advance(s,prepared.day,e);
 for(const [id,x] of Object.entries(exp)){
  const p=n.players[id],snapshot=match.input.snapshots.find(x=>x.playerId===id);
  ok(integer(x.ms,0,snapshot.allowedMinutes*60000),'EXPOSURE_MINUTES');
  if(x.ms===0)continue;
  const minutes=x.ms/60000,contact=Math.min(1,minutes/100*(p.position<=8?.75:.35)+x.contactActions/100),
   running=Math.min(1,minutes/100*(p.position<=8?.40:.75)+x.runningActions/150),mental=Math.min(1,minutes/100);
  const load=vector(contact,running,mental);
  for(const k of DOMAINS){p.fatigue[k]=unit(p.fatigue[k]+.40*load[k]);p.fitness[k]=unit(p.fitness[k]+.004*load[k])}
  if(contactModel(match.input.phaseModel)){
   const slot=assignment(match.input,p);
   if(slot!==natural(p)){learn(p,slot,minutes);p.practiceSlot=slot}
   else delete p.practiceSlot;
  }
  p.matchMs+=x.ms;
 }
 for(const event of result.events){
  const {injury,outPlayerId}=event.payload;
  if(event.type==='SUBSTITUTION'&&injury&&ms[outPlayerId]>0){
   n.players[outPlayerId].injury={...injury,until:n.day+injury.days,returnDate:windowDate(e,n.day+injury.days)};
  }
 }
 const crowd=matchCrowd(s.finances,scheduled(s,e,fixtureId)??match.pins);
 n.confirmed[fixtureId]={...(crowd?{crowd}:{}),...(match.coaching?{coaching:match.coaching,phases:result.phases}:{}),resultRevision:match.resultRevision,logHash:result.logHash,inputHash:result.inputHash,day:prepared.day,pinned:pinned(match),exposure:exp};
 return complete(n,key,digest,{fixtureId,resultRevision:match.resultRevision,logHash:result.logHash,totalMs:Object.values(ms).reduce((a,b)=>a+b,0)});
}
