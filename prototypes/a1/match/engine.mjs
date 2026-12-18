// Experimental synthetic-v2 match generator. No official rules or calibration.
import {canonicalHash,canonicalJSON,deriveStream} from '../deterministic.ts';
import {validateSportSelection,validateSportLog} from '../sport-validation.mjs';
export const ENGINE_VERSION='synthetic-match-v1', RNG_VERSION='xoshiro128ss-v1';
const HALF=2400000, STEP=20000;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const assert=(v,c)=>{if(!v)throw Error(c)};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const tacticKeys=['carryBias','width','defensivePressure','pace'];
const attributeKeys=['carry','defense','passing','goalKicking'];
const direction=(team,pins,period)=>(team===pins.homeTeamId)===(period===1)?1:-1;
const other=(t,pins)=>t===pins.homeTeamId?pins.awayTeamId:pins.homeTeamId;
function validateConfig(input,tactics){
  for(const p of input.snapshots)assert(p.attributes&&attributeKeys.every(k=>finite(p.attributes[k],1,20)),'MATCH_ATTRIBUTES');
  assert(tactics&&Object.keys(tactics).length===2,'MATCH_TACTICS');
  for(const t of input.teams){const x=tactics[t.teamId];assert(x&&Object.keys(x).length===tacticKeys.length&&tacticKeys.every(k=>finite(x[k],0,1)),'MATCH_TACTICS')}
}
export async function simulateMatch({input,pins,resultRevision,seed,tactics,engineVersion=ENGINE_VERSION,rngVersion=RNG_VERSION}){
  // Snapshot all caller data before awaiting. Canonical domain rejects non-JSON.
  const snapshot=JSON.parse(canonicalJSON({input,pins,resultRevision,seed,tactics,engineVersion,rngVersion}));
  ({input,pins,resultRevision,seed,tactics,engineVersion,rngVersion}=snapshot);
  assert(engineVersion===ENGINE_VERSION&&rngVersion===RNG_VERSION,'MATCH_VERSION');
  assert(Number.isSafeInteger(resultRevision)&&resultRevision>=1,'MATCH_REVISION');
  const {players,rosters,nominalShortfalls}=validateSportSelection(input,pins);validateConfig(input,tactics);
  const scope={universeId:input.universeId,fixtureId:input.fixtureId,resultRevision};
  const inputHash=await canonicalHash(snapshot), prefix=(await canonicalHash(scope)).slice(0,24);
  const random=await deriveStream(seed,rngVersion,input.universeId,'match',input.fixtureId,String(resultRevision),'phases');
  const rand=()=>random()/4294967296, pick=xs=>xs[Math.floor(rand()*xs.length)];
  const events=[], played=new Map([...players.keys()].map(id=>[id,0]));
  let period=1,clock=0,x=5000,ball='DEAD',poss=null,carrier=null,phase=0;
  const active=t=>[...rosters.get(t).active.keys()].sort();
  const attr=(id,k)=>players.get(id).attributes[k];
  const avg=(t,k)=>active(t).reduce((s,id)=>s+attr(id,k),0)/15;
  const emit=(type,t,payload,actors=[],causes=[],nx=x,nb=ball,np=poss)=>{
    const sequence=events.length+1,eventId='m-'+prefix+'-'+sequence;
    events.push({...scope,eventId,sequence,phaseId:'phase-'+period+'-'+phase,payloadVersion:1,payload,type,period,clockMs:clock,teamId:t,actorIds:actors,causeEventIds:causes,fieldBefore:{x,y:5000},fieldAfter:{x:nx,y:5000},ballStatusBefore:ball,ballStatusAfter:nb,possessionBefore:poss,possessionAfter:np});
    x=nx;ball=nb;poss=np;return eventId;
  };
  const last=()=>events.length?[events.at(-1).eventId]:[];
  const restart=(team,kind,where)=>{emit('RESTART',team,{kind,teamId:team},[],last(),where,'LIVE',team);carrier=pick(active(team))};
  function changes(){
    for(const t of [pins.homeTeamId,pins.awayTeamId]){
      const r=rosters.get(t);
      while(r.plan[r.index]&&(r.plan[r.index].period<period||(r.plan[r.index].period===period&&r.plan[r.index].notBeforeClockMs<=clock))){
        const s=r.plan[r.index],position=r.active.get(s.outPlayerId);
        assert(position&&r.bench.get(s.inPlayerId)?.has(position),'MATCH_PLAN');
        emit('SUBSTITUTION',t,{outPlayerId:s.outPlayerId,inPlayerId:s.inPlayerId,position},[s.outPlayerId,s.inPlayerId],last());
        r.active.delete(s.outPlayerId);r.bench.delete(s.inPlayerId);r.active.set(s.inPlayerId,position);r.index++;
      }
    }
  }
  function advance(){
    for(const r of rosters.values())for(const id of r.active.keys())if(played.get(id)+STEP>players.get(id).allowedMinutes*60000)return id;
    for(const r of rosters.values())for(const id of r.active.keys())played.set(id,played.get(id)+STEP);
    clock+=STEP;phase++;return null;
  }
  async function finish(reason=null){
    const checked=events.length?validateSportLog(input,pins,scope,events):null;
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
  if(nominalShortfalls.length){restart(pins.homeTeamId,'KICKOFF',5000);return finish('NOMINAL_MINUTES_LIMIT:'+nominalShortfalls.join(','))}
  for(period=1;period<=2;period++){
    clock=0;x=5000;ball='DEAD';poss=null;phase=0;
    if([...rosters.values()].some(r=>r.plan[r.index]&&(r.plan[r.index].period<period||(r.plan[r.index].period===period&&r.plan[r.index].notBeforeClockMs===0))))return finish('PERIOD_BOUNDARY_CHANGE_UNSUPPORTED');
    restart(period===1?pins.homeTeamId:pins.awayTeamId,'KICKOFF',5000);
    while(clock<HALF){
      const unavailable=advance();if(unavailable)return finish('ACTUAL_MINUTES_LIMIT:'+unavailable);
      const t=poss,o=other(t,pins),attack=tactics[t],def=tactics[o],dir=direction(t,pins,period);
      let restartFor=t,kind='DEAD_BALL_RESTART';
      const turnover=clamp(.10+(avg(o,'defense')-attr(carrier,'carry'))*.007+def.defensivePressure*.07-attack.carryBias*.025,.025,.30);
      if(rand()<turnover){
        const winner=pick(active(o));emit('TURNOVER',o,{fromTeamId:t,toTeamId:o,reason:'CONTACT_LOSS'},[winner],last(),x,'LIVE',o);carrier=winner;restartFor=o;
      }else if(rand()<clamp(.18+attack.width*.30-attack.carryBias*.20+(attr(carrier,'passing')-10)*.01,.04,.65)){
        const target=pick(active(t).filter(id=>id!==carrier));
        emit('PASS',t,{actorId:carrier,targetId:target,outcome:'RETAINED',metersDelta:0},[carrier,target],last());carrier=target;
      }else{
        const gain=clamp(Math.round((2+rand()*12+(attr(carrier,'carry')-avg(o,'defense'))*.45+attack.pace*2)*100),-500,2000);
        const nx=clamp(x+dir*gain,0,10000), metres=(nx-x)/100;
        const c=emit('CARRY',t,{actorId:carrier,targetId:null,outcome:'RETAINED',metersDelta:metres},[carrier],last(),nx);
        if(nx===(dir===1?10000:0)){
          const tr=emit('SCORE',t,{kind:'TRY',points:5,scorerId:carrier,tryEventId:null},[carrier],[c],x,'DEAD',null);
          const kicker=active(t).sort((a,b)=>attr(b,'goalKicking')-attr(a,'goalKicking')||(a<b?-1:a>b?1:0))[0];
          const success=rand()<clamp(.35+attr(kicker,'goalKicking')*.026,.05,.95);
          const attempt=emit('CONVERSION_ATTEMPT',t,{tryEventId:tr,success,kickerId:kicker},[kicker],[tr]);
          if(success)emit('SCORE',t,{kind:'CONVERSION',points:2,scorerId:kicker,tryEventId:tr},[kicker],[attempt]);
          restartFor=o;kind='SCORE_RESTART';
        }
      }
      // Fixed 80-second synthetic stoppage cadence; no claim about actual laws.
      if(ball==='LIVE'&&clock%(4*STEP)===0){restartFor=poss;emit('STOPPAGE',null,{reason:'DEAD_BALL'},[],last(),x,'DEAD',null)}
      if(ball==='DEAD'&&clock<HALF){changes();restart(restartFor,kind,kind==='SCORE_RESTART'?5000:x)}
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
  const data=Object.fromEntries([pins.homeTeamId,pins.awayTeamId].map(t=>[t,{tries:0,carries:0,passes:0,turnoversWon:0,meters:0,possessionMs:0}]));
  let prev=null;
  for(const e of events){
    const d=prev?.period===e.period?e.clockMs-prev.clockMs:e.clockMs;
    if(e.possessionBefore!==null)data[e.possessionBefore].possessionMs+=d;
    const row=data[e.teamId];
    if(row){if(e.type==='CARRY'){row.carries++;row.meters+=Math.round(e.payload.metersDelta*100)*direction(e.teamId,pins,e.period)}else if(e.type==='PASS')row.passes++;else if(e.type==='TURNOVER')row.turnoversWon++;else if(e.type==='SCORE'&&e.payload.kind==='TRY')row.tries++}
    prev=e;
  }
  for(const row of Object.values(data))row.meters/=100;
  return data;
}
