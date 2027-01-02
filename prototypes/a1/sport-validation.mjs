import {isSpatialModel,contactModel} from './match/spatial-laws.mjs';
import {validateSpatialLog} from './match/spatial-validation.mjs';
// Experimental sport layer. Synthetic profile only; no official-law claims.
export const STRICT_SPORT_PROFILE='synthetic-match-v2';
export const RUGBY_PHASE_MODEL='rugby-phases-v2';
export const BREAKAWAY_PHASE_MODEL='rugby-phases-v3';
export const enhancedPhases=model=>model===RUGBY_PHASE_MODEL||model===BREAKAWAY_PHASE_MODEL;
export const opensRunningLane=event=>event?.type==='PASS'&&event.payload.pattern==='WIDE'||event?.type==='OFFLOAD';
const HALF=2400000, EXTRA=600000, ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const ok=(v,c)=>{if(!v)throw Error(c)};
const id=v=>typeof v==='string'&&ID.test(v);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,ks)=>object(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const unique=v=>Array.isArray(v)&&new Set(v).size===v.length&&Array.from(v).every(id);
const positions=v=>Array.isArray(v)&&v.length>0&&new Set(v).size===v.length&&Array.from(v).every(n=>int(n,1,15));
const point=p=>keys(p,['x','y'])&&int(p.x,0,10000)&&int(p.y,0,10000);
const samePoint=(a,b)=>a.x===b.x&&a.y===b.y;
const at=(p,ms)=> (p-1)*HALF+ms;
const due=(s,p,ms)=>s.period<p||(s.period===p&&s.notBeforeClockMs<=ms);

// selection shape matches runtime.mjs; additional fixture pins are explicit maps.
// No assumption that snapshotRevision and selectionRevision are equal.
export function validateSportSelection(input,pins){
  const eligible=(p,n)=>p.eligiblePositions.includes(n)&&(contactModel(input.phaseModel)||n>3||p.frontRowEligibility.includes(n));
  const {universeId,fixtureId,windowId,teams,snapshots}=input;
  ok([universeId,fixtureId,windowId].every(id)&&Array.isArray(teams)&&teams.length===2&&Array.isArray(snapshots)&&snapshots.length===46,'SPORT_SCOPE');
  const tids=teams.map(t=>t.teamId);
  ok(unique(tids)&&pins?.universeId===universeId&&pins.fixtureId===fixtureId&&pins.windowId===windowId&&tids.includes(pins.homeTeamId)&&tids.includes(pins.awayTeamId)&&pins.homeTeamId!==pins.awayTeamId,'FIXTURE_PINS');
  ok(object(pins.snapshotRevisions)&&Object.keys(pins.snapshotRevisions).length===46&&object(pins.selectionRevisions)&&Object.keys(pins.selectionRevisions).length===2,'REVISION_PINS');
  const players=new Map(), rosters=new Map(), selected=new Set(), shortfalls=[];
  for(const p of snapshots){
    ok(id(p.playerId)&&!players.has(p.playerId)&&p.universeId===universeId&&p.fixtureId===fixtureId&&p.windowId===windowId&&tids.includes(p.teamId),'SNAPSHOT_SCOPE');
    ok(int(p.snapshotRevision,0,Number.MAX_SAFE_INTEGER)&&Object.hasOwn(pins.snapshotRevisions,p.playerId)&&pins.snapshotRevisions[p.playerId]===p.snapshotRevision,'SNAPSHOT_NOT_PINNED');
    ok(positions(p.eligiblePositions)&&Array.isArray(p.frontRowEligibility)&&new Set(p.frontRowEligibility).size===p.frontRowEligibility.length&&Array.from(p.frontRowEligibility).every(n=>int(n,1,3)&&p.eligiblePositions.includes(n)),'POSITION_DATA');
    const medical=p.availability==='UNAVAILABLE'&&p.allowedMinutes===0&&p.reasonCodes?.[0]==='INJURY'&&
      teams.some(t=>t.teamId===p.teamId&&t.medicalAbsences?.includes(p.playerId));
    ok(medical||['AVAILABLE','PARTIAL'].includes(p.availability)&&typeof p.allowedMinutes==='number'&&Number.isFinite(p.allowedMinutes)&&p.allowedMinutes>0&&p.allowedMinutes<=100,'PLAYER_UNAVAILABLE');
    players.set(p.playerId,p);
  }
  for(const t of teams){
    ok(t.fixtureId===fixtureId&&t.windowId===windowId&&int(t.selectionRevision,0,Number.MAX_SAFE_INTEGER)&&Object.hasOwn(pins.selectionRevisions,t.teamId)&&pins.selectionRevisions[t.teamId]===t.selectionRevision,'SELECTION_NOT_PINNED');
    ok(Array.isArray(t.starters)&&t.starters.length===15&&Array.isArray(t.bench)&&Array.isArray(t.medicalAbsences??[])&&t.bench.length+(t.medicalAbsences?.length??0)===8&&Array.isArray(t.plannedSubstitutions)&&t.plannedSubstitutions.length<=8,'ROSTER_SIZE');
    const active=new Map(), bench=new Map(), usedPositions=new Set();
    const get=pid=>{const p=players.get(pid);ok(p&&p.teamId===t.teamId&&!selected.has(pid),'DUPLICATE_OR_FOREIGN');selected.add(pid);return p};
    for(const id of t.medicalAbsences??[])ok(get(id).allowedMinutes===0,'MEDICAL_RESERVE');
    for(const s of t.starters){const p=get(s.playerId);ok(int(s.position,1,15)&&!usedPositions.has(s.position)&&eligible(p,s.position),'STARTER_POSITION');usedPositions.add(s.position);active.set(s.playerId,s.position)}
    for(const b of t.bench){const p=get(b.playerId);ok(positions(b.eligiblePositions)&&b.eligiblePositions.every(n=>eligible(p,n)),'BENCH_POSITION');bench.set(b.playerId,new Set(b.eligiblePositions))}
    rosters.set(t.teamId,{active:new Map(active),bench:new Map(bench),plan:t.plannedSubstitutions,index:0});
    // Feasibility over nominal clock: lower bounds + per-player duration caps.
    // A late dead-ball opportunity can still invalidate an otherwise feasible plan.
    const entered=new Map([...active.keys()].map(pid=>[pid,-1]));let last=-1;
    const times=[],links=[],caps=[];const limit=pid=>Math.floor(players.get(pid).allowedMinutes*60000);
    for(const s of t.plannedSubstitutions){
      ok(int(s.period,1,2)&&int(s.notBeforeClockMs,0,HALF),'PLAN_CLOCK');const time=at(s.period,s.notBeforeClockMs),pos=active.get(s.outPlayerId);
      ok(time>=last&&pos!==undefined&&bench.get(s.inPlayerId)?.has(pos),'PLAN_INELIGIBLE_OR_REENTRY');
      const i=times.length,j=entered.get(s.outPlayerId);times.push(time);
      if(i>0)links.push([i-1,i,0]);
      if(j<0)caps.push([i,limit(s.outPlayerId),s.outPlayerId]);else links.push([i,j,-limit(s.outPlayerId)]);
      active.delete(s.outPlayerId);bench.delete(s.inPlayerId);active.set(s.inPlayerId,pos);entered.set(s.inPlayerId,i);last=time;
    }
    for(const pid of active.keys()){const j=entered.get(pid);if(j<0){if(2*HALF>limit(pid))shortfalls.push(pid)}else times[j]=Math.max(times[j],2*HALF-limit(pid))}
    for(let pass=0;pass<times.length;pass++)for(const [a,b,w] of links)times[b]=Math.max(times[b],times[a]+w);
    for(const [i,cap,pid] of caps)if(times[i]>cap)shortfalls.push(pid);
    if(times.some(n=>n>2*HALF)||links.some(([a,b,w])=>times[b]<times[a]+w))shortfalls.push(t.teamId+':PLAN');
  }
  ok(selected.size===46,'UNSELECTED_SNAPSHOT');
  return {players,rosters,nominalShortfalls:[...new Set(shortfalls)]};
}

// Additional validation, not a simulation. Unsupported discriminants fail closed.
// Explicit input pins and ordered events are not a substitute for hash validation.
export function validateSportLog(input,pins,scope,events){
  const selection=validateSportSelection(input,pins);
  if(isSpatialModel(input.phaseModel))return validateSpatialLog(input,pins,scope,events,selection);
  const {players,rosters,nominalShortfalls}=selection;
  const strict=input.sportProfile===STRICT_SPORT_PROFILE;
  const enhanced=enhancedPhases(input.phaseModel);
  const tactical=enhanced||input.phaseModel==='top14-phase-v1';
  ok(input.phaseModel===pins.phaseModel&&(input.phaseModel===undefined||strict&&tactical),'PHASE_MODEL');
  if(enhanced)ok(keys(input.penaltyPlan,['teamId','choice'])&&rosters.has(input.penaltyPlan.teamId)&&
    ['AUTO','GOAL','TOUCH','TAP'].includes(input.penaltyPlan.choice),'PENALTY_PLAN');
  ok(strict?pins.sportProfile===STRICT_SPORT_PROFILE:input.sportProfile===undefined&&pins.sportProfile===undefined,'SPORT_PROFILE');
  ok(scope.universeId===input.universeId&&scope.fixtureId===input.fixtureId&&int(scope.resultRevision,1,Number.MAX_SAFE_INTEGER)&&Array.isArray(events)&&(strict||events.length>0),'LOG_SCOPE');
  const tids=[pins.homeTeamId,pins.awayTeamId],score=new Map(tids.map(t=>[t,0])),seen=new Map(),played=new Map([...players.keys()].map(p=>[p,0]));
  const ends=new Set();let prev=null,pending=null,terminal=false,instant=0,restartTeam=null,firstKickoff=null,carrier=null,required=null,award=null,formation=null;
  const summary=()=>Object.fromEntries([...played].map(([p,ms])=>[p,ms/60000]));
  const interrupted=reason=>({status:'INTERRUPTED',score:null,minutesPlayed:summary(),diagnostics:[reason],acceptedEvents:seen.size});
  if(nominalShortfalls.length)return interrupted('NOMINAL_MINUTES_LIMIT:'+nominalShortfalls.join(','));
  if(!events.length)return interrupted('PRESTART_INTERRUPTED');
  const other=t=>tids.find(x=>x!==t);
  const dueChange=(s,p,ms)=>due(s,p,ms)||(strict&&p===1&&ms>=HALF&&s.period===2&&s.notBeforeClockMs===0);
  for(let i=0;i<events.length;i++){
    if(i>=10000)return interrupted('EVENT_GUARD');
    const e=events[i],p=e.payload,t=e.teamId,r=rosters.get(t),type=e.type;
    ok(!terminal&&e.universeId===scope.universeId&&e.fixtureId===scope.fixtureId&&e.resultRevision===scope.resultRevision&&e.sequence===i+1&&id(e.eventId)&&!seen.has(e.eventId)&&id(e.phaseId)&&e.payloadVersion===(strict?2:1),'EVENT_SCOPE');
    ok(int(e.period,1,2)&&int(e.clockMs,0,Number.MAX_SAFE_INTEGER),'EVENT_CLOCK');if(e.clockMs>HALF+EXTRA)return interrupted('CLOCK_GUARD');
    ok(unique(e.actorIds)&&unique(e.causeEventIds)&&e.causeEventIds.every(x=>seen.has(x))&&(t===null||score.has(t)),'EVENT_ACTORS_CAUSES');
    for(const side of ['Before','After']){const b=e['ballStatus'+side],pos=e['possession'+side];ok(point(e['field'+side])&&['LIVE','DEAD'].includes(b)&&(b==='LIVE'?score.has(pos):pos===null),'BALL_STATE')}
    if(strict){
      ok(e.phaseId==='phase-'+e.period+'-'+e.clockMs,'PHASE_ID');
      ok(e.causeEventIds.length===(prev?1:0)&&(!prev||e.causeEventIds[0]===prev.eventId),'CAUSAL_PREDECESSOR');
      ok(!required||type===required||tactical&&required==='TACKLE'&&prev?.type==='CARRY'&&type==='EVASION','REQUIRED_NEXT_EVENT');
    }
    const before=e.ballStatusBefore,after=e.ballStatusAfter,pb=e.possessionBefore,pa=e.possessionAfter;
    if(!prev)ok(e.period===1&&e.clockMs===0&&type==='RESTART'&&before==='DEAD','START_EVENT');
    else if(e.period===prev.period){
      ok(e.clockMs>=prev.clockMs&&(!ends.has(e.period)||type==='MATCH_END')&&samePoint(e.fieldBefore,prev.fieldAfter)&&pb===prev.possessionAfter&&before===prev.ballStatusAfter,'CHAIN_TRANSITION');
    }else ok(e.period===2&&prev.period===1&&prev.type==='PERIOD_END'&&e.clockMs===0&&type==='RESTART'&&before==='DEAD','PERIOD_TRANSITION');
    const delta=prev?.period===e.period?e.clockMs-prev.clockMs:e.clockMs;
    instant=delta===0?instant+1:0;if(instant>100)return interrupted('INSTANT_GUARD');
    // Interval is attributed to the active players BEFORE the current event.
    for(const roster of rosters.values())for(const pid of roster.active.keys())if(played.get(pid)+delta>players.get(pid).allowedMinutes*60000)return interrupted('ACTUAL_MINUTES_LIMIT:'+pid);
    for(const roster of rosters.values())for(const pid of roster.active.keys())played.set(pid,played.get(pid)+delta);
    const actors=(...expected)=>ok(r&&unique(expected)&&expected.length===e.actorIds.length&&expected.every(x=>r.active.has(x)&&e.actorIds.includes(x)),'ACTOR_NOT_ACTIVE_TEAM');
    const noActors=()=>ok(e.actorIds.length===0,'UNEXPECTED_ACTORS');
    const shape=(...k)=>ok(keys(p,k),'PAYLOAD_SHAPE');
    const state=(b,a,x,y)=>ok(before===b&&after===a&&pb===x&&pa===y,'SPORT_TRANSITION');
    const still=()=>ok(samePoint(e.fieldBefore,e.fieldAfter),'UNEXPLAINED_MOVEMENT');
    if(pending)ok(['CONVERSION_ATTEMPT','SCORE'].includes(type),'PENDING_CONVERSION');
    if(prev?.period===e.period&&prev.clockMs>=HALF&&before==='DEAD'&&!pending&&(!strict||!required))ok((strict?['SUBSTITUTION','PERIOD_END','MATCH_END']:['PERIOD_END','MATCH_END']).includes(type),'LATE_DEAD_BALL');
    if(type==='RESTART'){
      if(strict){ok(!formation||prev?.type==='PERIOD_END','FORMATION_REQUIRED');formation=null;shape('kind','teamId','carrierId');actors(p.carrierId);carrier=p.carrierId;}else{shape('kind','teamId');noActors();}ok(r&&p.teamId===t&&['KICKOFF','SCORE_RESTART','DEAD_BALL_RESTART'].includes(p.kind),'RESTART_PAYLOAD');state('DEAD','LIVE',null,t);
      if(!prev||prev.period!==e.period){ok(p.kind==='KICKOFF'&&e.fieldAfter.x===5000&&(!firstKickoff||t===other(firstKickoff)),'KICKOFF');firstKickoff??=t;restartTeam=null;}
      else {ok(e.clockMs<HALF&&p.kind!=='KICKOFF','LATE_OR_DUPLICATE_RESTART');if(restartTeam)ok(p.kind==='SCORE_RESTART'&&t===restartTeam&&e.fieldAfter.x===5000,'SCORE_RESTART');else {ok(p.kind==='DEAD_BALL_RESTART','RESTART_KIND');still();if(strict&&award)ok(t===award,'RESTART_AWARD');}restartTeam=null;award=null;}
      for(const roster of rosters.values())ok(!roster.plan[roster.index]||!due(roster.plan[roster.index],e.period,e.clockMs),'MISSED_PLANNED_CHANGE');
    }else if(type==='CARRY'){
      shape('actorId','targetId','outcome','metersDelta');actors(p.actorId);state('LIVE','LIVE',t,t);ok(p.targetId===null&&p.outcome==='RETAINED'&&Number.isFinite(p.metersDelta)&&delta>0,'CARRY_PAYLOAD');
      if(strict){ok(p.actorId===carrier,'CARRIER_CONTINUITY');const breakaway=input.phaseModel===BREAKAWAY_PHASE_MODEL&&opensRunningLane(prev)&&rosters.get(t)?.active.get(carrier)>=11;ok(Math.abs(p.metersDelta)<=(breakaway?52:20),'CARRY_LIMIT');const goal=(t===pins.homeTeamId)===(e.period===1)?10000:0;required=e.fieldAfter.x===goal?'SCORE':'TACKLE';}
      // Synthetic pitch: x=0..10000 represents 100m; signed metres in fixed coordinates.
      ok(e.fieldAfter.y===e.fieldBefore.y&&Math.abs(p.metersDelta-(e.fieldAfter.x-e.fieldBefore.x)/100)<1e-9&&Math.abs(p.metersDelta)<=12*delta/1000,'CARRY_KINEMATICS');
    }else if(type==='PASS'){
      shape('actorId','targetId','outcome','metersDelta',...(tactical?['pattern']:[]));
      if(tactical)ok(['WIDE','LINK','POD'].includes(p.pattern),'PASS_PATTERN');
      actors(p.actorId,p.targetId);state('LIVE','LIVE',t,t);still();ok(p.actorId!==p.targetId&&p.outcome==='RETAINED'&&p.metersDelta===0&&delta>0,'PASS_PAYLOAD');
      if(strict){ok(p.actorId===carrier,'CARRIER_CONTINUITY');carrier=p.targetId;}
    }else if(tactical&&type==='EVASION'){
      shape('carrierId','defenderId');actors(p.carrierId);state('LIVE','LIVE',t,t);still();
      const dir=(t===pins.homeTeamId)===(e.period===1)?1:-1;
      ok(delta===0&&prev?.type==='CARRY'&&prev.payload.metersDelta*dir>=5&&
        p.carrierId===carrier&&rosters.get(other(t))?.active.has(p.defenderId),'EVASION_PAYLOAD');
      required='TACKLE';
    }else if(strict&&type==='TACKLE'){
      shape('carrierId','tacklerIds','outcome');ok(t===other(pb)&&p.carrierId===carrier&&rosters.get(pb)?.active.has(carrier)&&unique(p.tacklerIds)&&p.tacklerIds.length===1&&(p.outcome==='GROUNDED'||enhanced&&['DOMINANT','HELD'].includes(p.outcome)),'TACKLE_PAYLOAD');
      actors(...p.tacklerIds);state('LIVE','LIVE',pb,pb);still();ok(delta===0&&(prev?.type==='CARRY'||tactical&&prev?.type==='EVASION'&&p.tacklerIds[0]!==prev.payload.defenderId),'TACKLE_CAUSE');
      required=p.outcome==='HELD'?'OFFLOAD':'RUCK';
    }else if(enhanced&&type==='OFFLOAD'){
      shape('carrierId','targetId');actors(p.carrierId,p.targetId);state('LIVE','LIVE',t,t);still();
      ok(prev?.type==='TACKLE'&&prev.payload.outcome==='HELD'&&p.carrierId===carrier&&delta===0,'OFFLOAD_PAYLOAD');
      carrier=p.targetId;required=null;
    }else if(strict&&type==='RUCK'){
      shape('retainedByTeamId','outcome');actors(carrier);state('LIVE','LIVE',t,t);still();
      ok(delta===0&&prev?.type==='TACKLE'&&['RETAINED','LOST'].includes(p.outcome)&&p.retainedByTeamId===(p.outcome==='RETAINED'?t:other(t)),'RUCK_PAYLOAD');required=p.outcome==='LOST'?'TURNOVER':null;
    }else if(strict&&type==='KICK'){
      shape('actorId','targetId','outcome','metersDelta');actors(p.actorId);ok(p.actorId===carrier&&p.targetId===null&&['IN_FIELD','TOUCH'].includes(p.outcome)&&delta>0,'KICK_PAYLOAD');
      const dir=(t===pins.homeTeamId)===(e.period===1)?1:-1;
      ok(e.fieldBefore.y===e.fieldAfter.y&&Number.isFinite(p.metersDelta)&&Math.abs(p.metersDelta-(e.fieldAfter.x-e.fieldBefore.x)/100)<1e-9&&p.metersDelta*dir>=0&&p.metersDelta*dir<=45,'KICK_KINEMATICS');
      ok((dir===1?10000-e.fieldAfter.x:e.fieldAfter.x)>=100,'KICK_GOAL_BOUNDARY');
      if(p.outcome==='TOUCH'){state('LIVE','DEAD',t,null);award=other(t);formation='LINEOUT';carrier=null;required=null;}else{state('LIVE','LIVE',t,t);required='TURNOVER';}
    }else if(enhanced&&type==='BOX_KICK'){
      shape('kickerId','metersDelta');actors(p.kickerId);state('LIVE','LIVE',t,t);
      const dir=(t===pins.homeTeamId)===(e.period===1)?1:-1;
      const gain=(e.fieldAfter.x-e.fieldBefore.x)*dir;
      ok(prev?.type==='RUCK'&&prev.payload.outcome==='RETAINED'&&r.active.get(p.kickerId)===9&&delta>0&&
        gain>=800&&gain<=2900&&(dir===1?10000-e.fieldAfter.x:e.fieldAfter.x)>=100&&
        e.fieldBefore.y===e.fieldAfter.y&&p.metersDelta===(e.fieldAfter.x-e.fieldBefore.x)/100,'BOX_KICK_PAYLOAD');
      required='HIGH_BALL';
    }else if(enhanced&&type==='HIGH_BALL'){
      shape('kickingTeamId','winnerId','contenderId','outcome');actors(p.winnerId);still();
      ok(prev?.type==='BOX_KICK'&&p.kickingTeamId===prev.teamId&&rosters.get(other(t))?.active.has(p.contenderId)&&
        p.outcome===(t===p.kickingTeamId?'REGAINED':'RECEIVED')&&delta===0,'HIGH_BALL_PAYLOAD');
      state('LIVE','LIVE',p.kickingTeamId,t);carrier=p.winnerId;required=null;
    }else if(strict&&['SCRUM','LINEOUT'].includes(type)){
      shape('feedTeamId','winnerTeamId','receiverId','outcome');actors(p.receiverId);state('DEAD','LIVE',null,t);still();
      ok(formation===type&&p.feedTeamId===award&&p.winnerTeamId===t&&p.outcome===(t===award?'RETAINED':'STOLEN')&&delta===0&&e.clockMs<HALF,'FORMATION_PAYLOAD');
      for(const roster of rosters.values())ok(!roster.plan[roster.index]||!due(roster.plan[roster.index],e.period,e.clockMs),'MISSED_PLANNED_CHANGE');
      carrier=p.receiverId;formation=null;award=null;
    }else if(strict&&type==='INFRINGEMENT'){
      shape('offendingTeamId','reason');actors(...e.actorIds);ok(e.actorIds.length===1&&p.offendingTeamId===t&&t===other(pb)&&p.reason==='RUCK_OFFSIDE'&&delta===0&&prev?.type==='RUCK'&&prev.payload.outcome==='RETAINED','INFRINGEMENT_PAYLOAD');
      state('LIVE','DEAD',pb,null);still();award=pb;carrier=null;required='PENALTY_DECISION';
    }else if(strict&&type==='PENALTY_DECISION'){
      shape('awardedTeamId','choice');noActors();state('DEAD','DEAD',null,null);still();
      ok(t===award&&p.awardedTeamId===t&&(['GOAL','TAP'].includes(p.choice)||enhanced&&p.choice==='TOUCH')&&delta===0,'PENALTY_DECISION');
      const dir=(t===pins.homeTeamId)===(e.period===1)?1:-1;
      const withinRange=(dir===1?10000-e.fieldBefore.x:e.fieldBefore.x)<=4500;
      if(p.choice==='GOAL')ok(withinRange,'PENALTY_GOAL_RANGE');
      if(enhanced&&input.penaltyPlan.teamId===t&&input.penaltyPlan.choice!=='AUTO'){
        const expected=input.penaltyPlan.choice==='GOAL'&&!withinRange?'TOUCH':input.penaltyPlan.choice;
        ok(p.choice===expected,'PENALTY_PLAN_CHOICE');
      }
      required=p.choice==='GOAL'?'GOAL_ATTEMPT':p.choice==='TOUCH'?'PENALTY_TOUCH':null;
    }else if(enhanced&&type==='PENALTY_TOUCH'){
      shape('kickerId','metersDelta');actors(p.kickerId);state('DEAD','DEAD',null,null);
      const dir=(t===pins.homeTeamId)===(e.period===1)?1:-1;
      const gain=(e.fieldAfter.x-e.fieldBefore.x)*dir;
      ok(t===award&&prev?.type==='PENALTY_DECISION'&&prev.payload.choice==='TOUCH'&&delta===0&&
        gain>=-500&&gain<=4500&&(dir===1?10000-e.fieldAfter.x:e.fieldAfter.x)>=500&&
        e.fieldBefore.y===e.fieldAfter.y&&p.metersDelta===(e.fieldAfter.x-e.fieldBefore.x)/100,'PENALTY_TOUCH_PAYLOAD');
      formation='LINEOUT';required=null;
    }else if(strict&&type==='GOAL_ATTEMPT'){
      shape('kickerId','success');actors(p.kickerId);state('DEAD','DEAD',null,null);still();ok(t===award&&prev?.type==='PENALTY_DECISION'&&prev.payload.choice==='GOAL'&&typeof p.success==='boolean'&&delta===0,'GOAL_ATTEMPT');required=p.success?'SCORE':null;if(!p.success)award=other(t);
    }else if(type==='TURNOVER'){
      shape('fromTeamId','toTeamId','reason');actors(...e.actorIds);ok(e.actorIds.length>0&&p.toTeamId===t&&p.fromTeamId===other(t)&&(strict?e.actorIds.length===1&&delta===0&&((prev?.type==='RUCK'&&prev.payload.outcome==='LOST'&&p.reason==='CONTACT_LOSS')||(prev?.type==='KICK'&&prev.payload.outcome==='IN_FIELD'&&p.reason==='KICK_RECEIPT')):p.reason==='CONTACT_LOSS'&&delta>0),'TURNOVER_PAYLOAD');state('LIVE','LIVE',p.fromTeamId,t);still();if(strict){carrier=e.actorIds[0];required=null;}
    }else if(type==='STOPPAGE'){
      shape('reason');ok(t===null&&(p.reason==='DEAD_BALL'||strict&&p.reason==='KNOCK_ON'&&prev?.type==='RUCK'&&prev.payload.outcome==='RETAINED'),'STOPPAGE_PAYLOAD');noActors();ok(before==='LIVE'&&after==='DEAD'&&pa===null,'STOPPAGE_STATE');still();if(strict){award=p.reason==='KNOCK_ON'?other(pb):pb;formation=p.reason==='KNOCK_ON'?'SCRUM':null;carrier=null;}
    }else if(type==='SCORE'){
      shape('kind','points','scorerId','tryEventId');actors(p.scorerId);still();
      if(p.kind==='TRY'){
        state('LIVE','DEAD',t,null);const goal=(t===pins.homeTeamId)===(e.period===1)?10000:0;
        ok(!pending&&p.points===5&&p.tryEventId===null&&e.fieldBefore.x===goal&&prev?.type==='CARRY'&&prev.teamId===t&&prev.payload.actorId===p.scorerId&&e.causeEventIds.includes(prev.eventId),'TRY_CAUSE_OR_TERRITORY');pending={id:e.eventId,team:t,period:e.period,attempt:null,kicker:null};restartTeam=other(t);if(strict){ok(carrier===p.scorerId&&required==='SCORE','TRY_CARRIER');carrier=null;required='CONVERSION_ATTEMPT';}
      }else if(p.kind==='CONVERSION'){
        state('DEAD','DEAD',null,null);ok(pending?.attempt&&pending.team===t&&pending.period===e.period&&p.points===2&&p.tryEventId===pending.id&&p.scorerId===pending.kicker&&e.causeEventIds.includes(pending.attempt),'CONVERSION_LINK');pending=null;if(strict)required=null;
      }else if(strict&&p.kind==='PENALTY_GOAL'){state('DEAD','DEAD',null,null);ok(required==='SCORE'&&prev?.type==='GOAL_ATTEMPT'&&prev.payload.success&&prev.payload.kickerId===p.scorerId&&t===award&&p.points===3&&p.tryEventId===null,'PENALTY_GOAL_LINK');restartTeam=other(t);award=null;required=null;
      }else throw Error('UNSUPPORTED_SCORE');
      score.set(t,score.get(t)+p.points);
    }else if(type==='CONVERSION_ATTEMPT'){
      shape('tryEventId','success','kickerId');actors(p.kickerId);state('DEAD','DEAD',null,null);still();ok(pending&&!pending.attempt&&pending.team===t&&pending.period===e.period&&pending.id===p.tryEventId&&typeof p.success==='boolean'&&e.causeEventIds.includes(p.tryEventId),'ATTEMPT_LINK');
      if(p.success){pending.attempt=e.eventId;pending.kicker=p.kickerId}else pending=null;if(strict)required=p.success?'SCORE':null;
    }else if(type==='SUBSTITUTION'){
      shape('outPlayerId','inPlayerId','position');state('DEAD','DEAD',null,null);still();const s=r?.plan[r.index],pos=r?.active.get(p.outPlayerId);
      ok(s&&dueChange(s,e.period,e.clockMs)&&s.outPlayerId===p.outPlayerId&&s.inPlayerId===p.inPlayerId&&pos===p.position&&r.bench.get(p.inPlayerId)?.has(pos)&&e.actorIds.length===2&&e.actorIds.includes(p.outPlayerId)&&e.actorIds.includes(p.inPlayerId),'CHANGE_INELIGIBLE_OR_REENTRY');
      r.active.delete(p.outPlayerId);r.bench.delete(p.inPlayerId);r.active.set(p.inPlayerId,pos);r.index++;
    }else if(type==='PERIOD_END'){
      shape('period');noActors();state('DEAD','DEAD',null,null);still();ok(t===null&&p.period===e.period&&e.clockMs>=HALF&&delta===0&&!pending&&!ends.has(e.period),'PERIOD_END');if(strict)for(const roster of rosters.values())ok(!roster.plan[roster.index]||!dueChange(roster.plan[roster.index],e.period,e.clockMs),'MISSED_PLANNED_CHANGE');formation=null;award=null;ends.add(e.period);
    }else if(type==='MATCH_END'){
      shape('status');noActors();state('DEAD','DEAD',null,null);still();ok(t===null&&p.status==='COMPLETED'&&e.period===2&&ends.size===2&&prev?.type==='PERIOD_END'&&delta===0&&!pending,'MATCH_END');terminal=true;
    }else throw Error('UNSUPPORTED_EVENT');
    seen.set(e.eventId,e);prev=e;
  }
  if(!terminal)return interrupted('INCOMPLETE_LOG');
  return {status:'COMPLETED',score:Object.fromEntries(score),minutesPlayed:summary(),diagnostics:[],acceptedEvents:seen.size};
}
