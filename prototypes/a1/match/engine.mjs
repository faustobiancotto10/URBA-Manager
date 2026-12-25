// Experimental synthetic-v2 match generator. Score-distribution fit only; no official rules or validated realism.
import {canonicalHash,canonicalJSON,deriveStream} from '../deterministic.ts';
import {validateSportSelection,validateSportLog,STRICT_SPORT_PROFILE,BREAKAWAY_PHASE_MODEL,enhancedPhases,opensRunningLane} from '../sport-validation.mjs';
import {isSpatialModel} from './spatial-laws.mjs';
import {validBook,validChanges} from './strategy.mjs';
import {simulateSpatial} from './spatial.mjs';
import {continuousTrack,significantSequences} from './highlights.mjs';
import {ENGINE_VERSION,RNG_VERSION} from "./versions.mjs";
export {ENGINE_VERSION,RNG_VERSION};
const HALF=2400000;
// Version-pinned parameters, selected on a 50-seed development sample.
export const MODEL=Object.freeze({minPhaseMs:14000,maxPhaseMs:30000,kickBase:.10,penaltyBase:.065,carryBase:4.4,carrySpread:8,contactLoss:.15,stoppage:.055,knockOn:.035});
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const assert=(v,c)=>{if(!v)throw Error(c)};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const tacticKeys=['carryBias','width','defensivePressure','pace','kickBias'];
const attributeKeys=['carry','defense','passing','goalKicking','kicking','ruck'];
const direction=(team,pins,period)=>(team===pins.homeTeamId)===(period===1)?1:-1;
const other=(t,pins)=>t===pins.homeTeamId?pins.awayTeamId:pins.homeTeamId;
function validateConfig(input,tactics){
  for(const p of input.snapshots)assert(p.attributes&&attributeKeys.every(k=>finite(p.attributes[k],1,20)),'MATCH_ATTRIBUTES');
  assert(tactics&&Object.keys(tactics).length===2,'MATCH_TACTICS');
  for(const t of input.teams){const x=tactics[t.teamId];assert(x&&Object.keys(x).length===tacticKeys.length&&tacticKeys.every(k=>finite(x[k],0,1)),'MATCH_TACTICS')}
}
// A confirmed match is an event stream. Recompute all derived values with
// the same validation as a fresh simulation, independently of host math.
async function spatialResult({input,pins,engineVersion,rngVersion,coaching},scope,inputHash,events,reason,phases){
    const checked=validateSportLog(input,pins,scope,events);
    const status=checked.status;
    const result={...scope,engineVersion,rngVersion,inputHash,status,score:checked.score,
      stats:status==='COMPLETED'?summarize(events,pins):null,minutesPlayed:checked.minutesPlayed,
      diagnostics:reason?[reason]:checked.diagnostics,events,logHash:await canonicalHash(events)};
    if(coaching)result.phases=phases??[];
    return result;
}
export async function recordedSpatialResult(match,events,phases){
  const {input,pins,resultRevision}=match;
  validateSportSelection(input,pins);
  validateConfig(input,match.tactics);
  const scope={universeId:input.universeId,fixtureId:input.fixtureId,resultRevision};
  const prefix=(await canonicalHash(scope)).slice(0,24);
  assert(events.length&&events.every((e,i)=>e.eventId===`m-${prefix}-${i+1}`),'EVENT_SCOPE');
  return spatialResult(match,scope,await canonicalHash(match),events,null,phases);
}
export async function simulateMatch({input,pins,resultRevision,seed,tactics,coaching,engineVersion=ENGINE_VERSION,rngVersion=RNG_VERSION},options={}){
  // Snapshot all caller data before awaiting. Canonical domain rejects non-JSON.
  const snapshot=JSON.parse(canonicalJSON({input,pins,resultRevision,seed,tactics,engineVersion,rngVersion,...(coaching!==undefined?{coaching}:{})}));
  ({input,pins,resultRevision,seed,tactics,coaching,engineVersion,rngVersion}=snapshot);
  if(coaching!==undefined)assert(['rugby-spatial-v13','rugby-spatial-v14'].includes(input.phaseModel)&&Array.isArray(coaching)&&coaching.length===2&&coaching.every(c=>
    validBook(c?.book)&&validChanges(c.changes)&&Array.isArray(c.practice)&&c.practice.length===3&&c.practice.every(row=>
      Array.isArray(row)&&row.length===7&&row.every(n=>Number.isInteger(n)&&n>=0&&n<=100))),'MATCH_TACTICS');
  assert(engineVersion===ENGINE_VERSION&&rngVersion===RNG_VERSION,'MATCH_VERSION');
  assert(Number.isSafeInteger(resultRevision)&&resultRevision>=1,'MATCH_REVISION');
  const {players,rosters,nominalShortfalls}=validateSportSelection(input,pins);validateConfig(input,tactics);
  assert(input.sportProfile===STRICT_SPORT_PROFILE&&pins.sportProfile===STRICT_SPORT_PROFILE,'SPORT_PROFILE');
  const scope={universeId:input.universeId,fixtureId:input.fixtureId,resultRevision};
  const inputHash=await canonicalHash(snapshot), prefix=(await canonicalHash(scope)).slice(0,24);
  if(isSpatialModel(input.phaseModel)){
    const rnd=await deriveStream(seed,rngVersion,input.universeId,'match',input.fixtureId,String(resultRevision),input.phaseModel);
    const simulated=nominalShortfalls.length?{events:[],track:null,reason:'NOMINAL_MINUTES_LIMIT:'+nominalShortfalls.join(',')}:
      simulateSpatial({input,pins,rosters,snapshots:players,scope,prefix,tactics,coaching,rand:()=>rnd()/4294967296,capture:options.capture===true,trace:options.trace});
    const {events,track,reason}=simulated;
    const result=await spatialResult(snapshot,scope,inputHash,events,reason,simulated.phases);
    const {status}=result;
    if(track&&options.capture&&status==='COMPLETED'){
      const clips=significantSequences(events,pins.homeTeamId);
      if(options.continuous){
        result.segments=continuousTrack(track,clips);
        return result;
      }
      result.clips=clips.map(clip=>{
        const rows=track[clip.period-1];
        const samples=rows.slice(clip.tickStart,clip.tickEnd+1);
        let previous=clip.tickStart;
        while(rows[previous].length===97)previous--;
        const motion={};
        if(input.phaseModel==='rugby-spatial-v14')samples.forEach((row,i)=>{if(row.motion)motion[i]=row.motion});
        return {...clip,samples,...(Object.keys(motion).length?{motion}:{}),shirtNumbers:rows[previous].slice(97)};
      });
    }
    return result;
  }
  const enhanced=enhancedPhases(input.phaseModel);
  const breakaways=input.phaseModel===BREAKAWAY_PHASE_MODEL;
  const tactical=enhanced||input.phaseModel==='top14-phase-v1';
  const random=await deriveStream(seed,rngVersion,input.universeId,'match',input.fixtureId,String(resultRevision),enhanced?input.phaseModel:tactical?'top14-phases-v1':'phases-v2');
  const rand=()=>random()/4294967296, pick=xs=>xs[Math.floor(rand()*xs.length)];
  const events=[], played=new Map([...players.keys()].map(id=>[id,0]));
  let period=1,clock=0,x=5000,ball='DEAD',poss=null,carrier=null,phase=0;
  const active=t=>[...rosters.get(t).active.keys()].sort();
  const attr=(id,k)=>players.get(id).attributes[k];
  const position=(t,id)=>rosters.get(t).active.get(id);
  const selectPosition=(t,positions)=>active(t).filter(id=>positions.includes(position(t,id)));
  function receiver(t,carrier,attack){
    const pos=position(t,carrier);
    let role,desired;
    if(pos<=8){
      role='LINK';desired=[9,10];
    }else if(attack.width>.62||(attack.width>.45&&rand()<.33)){
      role='WIDE';desired=pos===9?[10,12,13]:[11,12,13,14,15];
    }else{
      role='POD';desired=phase%2===0?[1,2,4]:[3,5,8];
    }
    const candidates=selectPosition(t,desired).filter(id=>id!==carrier);
    return {target:pick(candidates.length?candidates:active(t).filter(id=>id!==carrier)),pattern:role};
  }
  const avg=(t,k)=>active(t).reduce((s,id)=>s+attr(id,k),0)/15;
  const emit=(type,t,payload,actors=[],causes=[],nx=x,nb=ball,np=poss)=>{
    const sequence=events.length+1,eventId='m-'+prefix+'-'+sequence;
    events.push({...scope,eventId,sequence,phaseId:'phase-'+period+'-'+clock,payloadVersion:2,payload,type,period,clockMs:clock,teamId:t,actorIds:actors,causeEventIds:causes,fieldBefore:{x,y:5000},fieldAfter:{x:nx,y:5000},ballStatusBefore:ball,ballStatusAfter:nb,possessionBefore:poss,possessionAfter:np});
    x=nx;ball=nb;poss=np;return eventId;
  };
  const last=()=>events.length?[events.at(-1).eventId]:[];
  const restart=(team,kind,where)=>{carrier=pick(active(team));emit('RESTART',team,{kind,teamId:team,carrierId:carrier},[carrier],last(),where,'LIVE',team)};
  function changes(){
    for(const t of [pins.homeTeamId,pins.awayTeamId]){
      const r=rosters.get(t);
      while(r.plan[r.index]&&(r.plan[r.index].period<period||(r.plan[r.index].period===period&&r.plan[r.index].notBeforeClockMs<=clock)||(period===1&&clock>=HALF&&r.plan[r.index].period===2&&r.plan[r.index].notBeforeClockMs===0))){
        const s=r.plan[r.index],position=r.active.get(s.outPlayerId);
        assert(position&&r.bench.get(s.inPlayerId)?.has(position),'MATCH_PLAN');
        emit('SUBSTITUTION',t,{outPlayerId:s.outPlayerId,inPlayerId:s.inPlayerId,position},[s.outPlayerId,s.inPlayerId],last());
        r.active.delete(s.outPlayerId);r.bench.delete(s.inPlayerId);r.active.set(s.inPlayerId,position);r.index++;
      }
    }
  }
  function advance(step){
    for(const r of rosters.values())for(const id of r.active.keys())if(played.get(id)+step>players.get(id).allowedMinutes*60000)return id;
    for(const r of rosters.values())for(const id of r.active.keys())played.set(id,played.get(id)+step);
    clock+=step;phase++;return null;
  }
  async function finish(reason=null){
    const checked=validateSportLog(input,pins,scope,events);
    const status=reason?'INTERRUPTED':checked?.status;
    assert(status==='INTERRUPTED'||status==='COMPLETED','MATCH_STATUS');
    if(!reason)assert(checked.status==='COMPLETED','GENERATOR_INVALID');
    const score=status==='COMPLETED'?checked.score:null;
    const stats=status==='COMPLETED'?summarize(events,pins):null;
    const minutesPlayed=checked?.minutesPlayed??Object.fromEntries([...played].map(([id,ms])=>[id,ms/60000]));
    const diagnostics=reason?[reason]:checked.diagnostics;
    const result={...scope,engineVersion,rngVersion,inputHash,status,score,stats,minutesPlayed,diagnostics,events};
    return {...result,logHash:await canonicalHash(events)};
  }
  if(nominalShortfalls.length){return finish('NOMINAL_MINUTES_LIMIT:'+nominalShortfalls.join(','))}
  for(period=1;period<=2;period++){
    clock=0;x=5000;ball='DEAD';poss=null;phase=0;
    if(period===1&&[...rosters.values()].some(r=>r.plan[r.index]?.period===1&&r.plan[r.index].notBeforeClockMs===0))return finish('PRESTART_CHANGE_UNSUPPORTED');
    restart(period===1?pins.homeTeamId:pins.awayTeamId,'KICKOFF',5000);
    while(clock<HALF){
      const left=HALF-clock;
      // Partition the remaining clock without leaving a sub-minimum final phase.
      const sampled=Math.round(MODEL.minPhaseMs+rand()*(MODEL.maxPhaseMs-MODEL.minPhaseMs));
      const step=left<=MODEL.maxPhaseMs?left:Math.min(sampled,left-MODEL.minPhaseMs);
      const unavailable=advance(step);if(unavailable)return finish('ACTUAL_MINUTES_LIMIT:'+unavailable);
      const t=poss,o=other(t,pins),attack=tactics[t],def=tactics[o],dir=direction(t,pins,period);
      const remaining=(dir===1?10000-x:x)/100;
      let restartFor=t,kind='DEAD_BALL_RESTART',formation=null;
      const kicker=()=>active(t).sort((a,b)=>attr(b,'goalKicking')-attr(a,'goalKicking')||(a<b?-1:a>b?1:0))[0];
      const winBall=(reason)=>{const winner=pick(active(o));emit('TURNOVER',o,{fromTeamId:t,toTeamId:o,reason},[winner],last(),x,'LIVE',o);carrier=winner;restartFor=o};
      if(enhanced&&remaining>34&&events.at(-1).type==='RUCK'&&events.at(-1).payload.outcome==='RETAINED'&&rand()<.12+attack.kickBias*.16){
        const k=selectPosition(t,[9])[0];
        const distance=Math.round(clamp(12+rand()*13+(attr(k,'kicking')-10)*.4,8,29)*100);
        const nx=x+dir*distance;
        emit('BOX_KICK',t,{kickerId:k,metersDelta:(nx-x)/100},[k],last(),nx);
        const chaser=pick(selectPosition(t,[11,14,15])),receiver=pick(selectPosition(o,[11,14,15]));
        const regained=rand()<clamp(.27+(attr(chaser,'defense')-attr(receiver,'passing'))*.018+(attr(k,'kicking')-10)*.014,.09,.52);
        const winnerTeam=regained?t:o;
        carrier=regained?chaser:receiver;
        emit('HIGH_BALL',winnerTeam,{kickingTeamId:t,winnerId:carrier,contenderId:regained?receiver:chaser,outcome:regained?'REGAINED':'RECEIVED'},[carrier],last(),x,'LIVE',winnerTeam);
      }else if(remaining>25&&rand()<clamp(MODEL.kickBase+.19*attack.kickBias+(remaining>65?.07:0),.05,.40)){
        const distance=Math.min(remaining-1,clamp(18+rand()*20+(attr(carrier,'kicking')-10)*.5,8,45));
        const nx=clamp(x+dir*Math.round(distance*100),0,10000),touch=rand()<.25;
        emit('KICK',t,{actorId:carrier,targetId:null,outcome:touch?'TOUCH':'IN_FIELD',metersDelta:(nx-x)/100},[carrier],last(),nx,touch?'DEAD':'LIVE',touch?null:t);
        if(touch){restartFor=o;formation='LINEOUT';carrier=null}else winBall('KICK_RECEIPT');
      }else if(rand()<clamp(.13+attack.width*.30-attack.carryBias*.14+(attr(carrier,'passing')-10)*.008,.03,.60)){
        const pass=tactical?receiver(t,carrier,attack):{target:pick(active(t).filter(id=>id!==carrier))};
        const {target}=pass;
        emit('PASS',t,{actorId:carrier,targetId:target,outcome:'RETAINED',metersDelta:0,...(tactical?{pattern:pass.pattern}:{})},[carrier,target],last());carrier=target;
      }else{
        const gainSample=MODEL.carryBase+rand()*MODEL.carrySpread+(attr(carrier,'carry')-avg(o,'defense'))*.32+attack.pace;
        const initialDefender=tactical?pick(selectPosition(o,position(t,carrier)<=8?[4,5,6,7,8]:[10,11,12,13,14])):null;
        const dodge=tactical&&remaining>gainSample+5&&rand()<clamp(.14+(attr(carrier,'carry')-attr(initialDefender,'defense'))*.018+attack.width*.10,.04,.37);
        const escape=breakaways&&remaining>20&&position(t,carrier)>=11&&opensRunningLane(events.at(-1))&&
          rand()<clamp(.09+(attr(carrier,'carry')-avg(o,'defense'))*.02+attack.width*.07,.03,.28);
        const gain=escape?Math.round((22+rand()*30)*100):
          clamp(Math.round((gainSample*(enhanced?.75:1)+(dodge?5:0))*100),-400,tactical?1850:1500);
        const nx=clamp(x+dir*gain,0,10000),metres=(nx-x)/100;
        const c=emit('CARRY',t,{actorId:carrier,targetId:null,outcome:'RETAINED',metersDelta:metres},[carrier],last(),nx);
        if(nx===(dir===1?10000:0)){
          const tr=emit('SCORE',t,{kind:'TRY',points:5,scorerId:carrier,tryEventId:null},[carrier],[c],x,'DEAD',null);
          const k=kicker(),success=rand()<clamp(.30+attr(k,'goalKicking')*.027,.05,.94);
          const a=emit('CONVERSION_ATTEMPT',t,{tryEventId:tr,success,kickerId:k},[k],[tr]);
          if(success)emit('SCORE',t,{kind:'CONVERSION',points:2,scorerId:k,tryEventId:tr},[k],[a]);
          restartFor=o;kind='SCORE_RESTART';carrier=null;
        }else{
          if(dodge||escape)emit('EVASION',t,{carrierId:carrier,defenderId:initialDefender},[carrier],last());
          const defender=tactical?(dodge||escape?pick(active(o).filter(id=>id!==initialDefender)):initialDefender):pick(active(o));
          const dominant=enhanced&&!dodge&&!escape&&rand()<clamp(.20+(attr(defender,'defense')-attr(carrier,'carry'))*.024+def.defensivePressure*.08,.07,.45);
          const offload=enhanced&&!dominant&&rand()<clamp(.11+(attr(carrier,'passing')-10)*.012+attack.width*.09,.04,.30);
          emit('TACKLE',o,{carrierId:carrier,tacklerIds:[defender],outcome:dominant?'DOMINANT':offload?'HELD':'GROUNDED'},[defender],last());
          if(offload){
            const {target}=receiver(t,carrier,attack);
            emit('OFFLOAD',t,{carrierId:carrier,targetId:target},[carrier,target],last());
            carrier=target;
          }else{
            const risk=clamp(MODEL.contactLoss+(attr(defender,'defense')-attr(carrier,'ruck'))*.009+def.defensivePressure*.06-attack.carryBias*.035+(dominant?.10:0),.045,.42);
            const lost=rand()<risk;
            emit('RUCK',t,{retainedByTeamId:lost?o:t,outcome:lost?'LOST':'RETAINED'},[carrier],last());
            if(lost)winBall('CONTACT_LOSS');
            else if(rand()<MODEL.penaltyBase){
              emit('INFRINGEMENT',o,{offendingTeamId:o,reason:'RUCK_OFFSIDE'},[defender],last(),x,'DEAD',null);
              const distance=(dir===1?10000-x:x)/100;
              const pref=enhanced&&input.penaltyPlan?.teamId===t?input.penaltyPlan.choice:'AUTO';
              const choice=pref==='AUTO'
                ? distance<=45&&rand()<.68?'GOAL':enhanced&&distance>10&&rand()<.68?'TOUCH':'TAP'
                : pref==='GOAL'&&distance>45?'TOUCH':pref;
              emit('PENALTY_DECISION',t,{awardedTeamId:t,choice},[],last());
              if(choice==='GOAL'){
                const k=kicker(),success=rand()<clamp(.44+attr(k,'goalKicking')*.025-distance*.008,.10,.92);
                emit('GOAL_ATTEMPT',t,{kickerId:k,success},[k],last());
                if(success){emit('SCORE',t,{kind:'PENALTY_GOAL',points:3,scorerId:k,tryEventId:null},[k],last());kind='SCORE_RESTART'}
                restartFor=o;
              }else if(choice==='TOUCH'){
                const k=kicker(),gain=Math.min(distance-5,22+attr(k,'kicking')*.65+rand()*8);
                const nx=x+dir*Math.round(gain*100);
                emit('PENALTY_TOUCH',t,{kickerId:k,metersDelta:(nx-x)/100},[k],last(),nx);
                formation='LINEOUT';
              }
              carrier=null;
            }else if(rand()<MODEL.knockOn){
              emit('STOPPAGE',null,{reason:'KNOCK_ON'},[],last(),x,'DEAD',null);restartFor=o;formation='SCRUM';carrier=null;
            }
          }
        }
      }
      if(ball==='LIVE'&&(clock===HALF||rand()<MODEL.stoppage)){restartFor=poss;emit('STOPPAGE',null,{reason:'DEAD_BALL'},[],last(),x,'DEAD',null);carrier=null}
      if(ball==='DEAD'){
        changes();
        if(clock<HALF){
          if(formation){
            const feed=restartFor,rival=other(feed,pins);
            const winner=rand()<clamp(.78+(avg(feed,'ruck')-avg(rival,'ruck'))*.014,.50,.94)?feed:rival;
            carrier=pick(active(winner));
            emit(formation,winner,{feedTeamId:feed,winnerTeamId:winner,receiverId:carrier,outcome:winner===feed?'RETAINED':'STOLEN'},[carrier],last(),x,'LIVE',winner);
          }else restart(restartFor,kind,kind==='SCORE_RESTART'?5000:x);
        }
      }
    }
    assert(ball==='DEAD','HALF_NOT_DEAD');
    emit('PERIOD_END',null,{period},[],last());
    if(period===2)emit('MATCH_END',null,{status:'COMPLETED'},[],last());
  }
  return finish();
}
// Observed action counts and possession clock by pre-event possession.
// No attempt to infer unobserved tackle, ruck, or player tracking statistics.
export function summarize(events,pins){
  const data=Object.fromEntries([pins.homeTeamId,pins.awayTeamId].map(t=>[t,{tries:0,carries:0,passes:0,turnoversWon:0,meters:0,possessionMs:0,kicks:0,tackles:0,rucks:0,penalties:0,penaltyGoals:0,phases:0,scrumsWon:0,lineoutsWon:0}]));
  const spatial=isSpatialModel(pins.phaseModel);
  if(spatial||enhancedPhases(pins.phaseModel))for(const row of Object.values(data)){
    Object.assign(row,{boxKicks:0,highBallsWon:0,tacklesDominant:0,goalAttempts:0,offloads:0});
  }
  let prev=null;
  for(const e of events){
    const d=prev?.period===e.period?e.clockMs-prev.clockMs:e.clockMs;
    if(e.possessionBefore!==null)data[e.possessionBefore].possessionMs+=d;
    const row=data[e.teamId];
    if(['EVASION','LINE_BREAK'].includes(e.type)&&row)row.defendersBeaten=(row.defendersBeaten??0)+1;
    if(row&&(spatial||enhancedPhases(pins.phaseModel))){
      if(e.type==='BOX_KICK'){row.kicks++;row.boxKicks++;}
      if(e.type==='PENALTY_TOUCH')row.kicks++;
      if(e.type==='HIGH_BALL')row.highBallsWon++;
      if(e.type==='TACKLE'&&e.payload.outcome==='DOMINANT')row.tacklesDominant++;
      if(e.type==='OFFLOAD')row.offloads++;
      if(['GOAL_ATTEMPT','CONVERSION_ATTEMPT','DROP_ATTEMPT'].includes(e.type))row.goalAttempts++;
    }
    if(row&&spatial){
      if(e.type==='MAUL')row.mauls=(row.mauls??0)+1;
      if(e.type==='SKILL')row.skills=(row.skills??0)+1;
      if(['KICK','BOX_KICK'].includes(e.type)&&e.payload.intent==='EXIT')row.exits=(row.exits??0)+1;
      if(e.type==='LINE_BREAK')row.lineBreaks=(row.lineBreaks??0)+1;
      if(e.type==='KICK_TOUCH'&&e.payload.fifty)row.fiftyTwentyTwos=(row.fiftyTwentyTwos??0)+1;
      if(e.type==='SCORE'&&e.payload.kind==='DROP_GOAL')row.drops=(row.drops??0)+1;
    }
    if(row){if(spatial?e.type==='RUCK'&&e.payload.outcome!=='FORMED':d>0)row.phases++;if(e.type==='KICK')row.kicks++;else if(e.type==='SCRUM')row.scrumsWon++;else if(e.type==='LINEOUT')row.lineoutsWon++;else if(e.type==='TACKLE')row.tackles++;else if(e.type==='RUCK'&&(!spatial||e.payload.outcome!=='FORMED'))row.rucks++;else if(e.type==='PENALTY_DECISION')row.penalties++;else if(e.type==='SCORE'&&e.payload.kind==='PENALTY_GOAL')row.penaltyGoals++;else if(e.type==='CARRY'){row.carries++;row.meters+=Math.round(e.payload.metersDelta*100)*direction(e.teamId,pins,e.period)}else if(e.type==='PASS')row.passes++;else if(e.type==='TURNOVER')row.turnoversWon++;else if(e.type==='SCORE'&&['TRY','PENALTY_TRY'].includes(e.payload.kind))row.tries++}
    prev=e;
  }
  for(const row of Object.values(data))row.meters/=100;
  return data;
}
