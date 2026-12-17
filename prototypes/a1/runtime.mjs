// Isolated A1 runtime prototype; not a full contract or persistent adapter.
function ensure(ok,reason){if(!ok)throw Error(reason);}

function id(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(x);}

function copyJSON(v,depth=0){
  ensure(depth<=64,"STATE_DEPTH");
  if(v===null||typeof v==="string"||typeof v==="boolean")return v;
  if(typeof v==="number"){ensure(Number.isFinite(v),"INVALID_STATE");return Object.is(v,-0)?0:v;}
  ensure(v&&typeof v==="object","INVALID_STATE");
  if(Array.isArray(v)){ensure(Reflect.ownKeys(v).length===v.length+1,"INVALID_STATE");return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));ensure(d&&"value" in d,"INVALID_STATE");return copyJSON(d.value,depth+1);});}
  ensure(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null,"INVALID_STATE");
  const keys=Object.keys(v);ensure(Reflect.ownKeys(v).length===keys.length,"INVALID_STATE");
  return Object.fromEntries(keys.map(k=>{const d=Object.getOwnPropertyDescriptor(v,k);ensure(d&&"value" in d,"INVALID_STATE");return [k,copyJSON(d.value,depth+1)];}));
}

function validateSelection(input){
  const {universeId,fixtureId,windowId,teams,snapshots}=input;
  ensure([universeId,fixtureId,windowId].every(id)&&Array.isArray(teams)&&teams.length===2&&Array.isArray(snapshots)&&snapshots.length===46,"INVALID_SELECTION_SCOPE");
  const teamIds=new Set(teams.map(t=>t.teamId));ensure(teamIds.size===2&&[...teamIds].every(id),"INVALID_TEAMS");
  const byPlayer=new Map();
  for(const p of snapshots){
    ensure(id(p.playerId)&&!byPlayer.has(p.playerId)&&p.universeId===universeId&&p.fixtureId===fixtureId&&p.windowId===windowId&&teamIds.has(p.teamId),"SNAPSHOT_SCOPE");
    ensure(Number.isSafeInteger(p.snapshotRevision)&&p.snapshotRevision>=0&&Array.isArray(p.eligiblePositions)&&p.eligiblePositions.length>0&&new Set(p.eligiblePositions).size===p.eligiblePositions.length&&p.eligiblePositions.every(x=>Number.isInteger(x)&&x>=1&&x<=15)&&Array.isArray(p.frontRowEligibility)&&p.frontRowEligibility.every(x=>[1,2,3].includes(x)),"POSITION_DATA");
    ensure(["AVAILABLE","PARTIAL"].includes(p.availability)&&Number.isFinite(p.allowedMinutes)&&p.allowedMinutes>0&&p.allowedMinutes<=100,"PLAYER_UNAVAILABLE");
    byPlayer.set(p.playerId,p);
  }
  const selected=new Set();
  for(const t of teams){
    ensure(t.fixtureId===fixtureId&&t.windowId===windowId&&Number.isSafeInteger(t.selectionRevision)&&t.selectionRevision>=0,"SELECTION_SCOPE");
    ensure(Array.isArray(t.starters)&&t.starters.length===15&&Array.isArray(t.bench)&&t.bench.length===8&&Array.isArray(t.plannedSubstitutions)&&t.plannedSubstitutions.length<=8,"ROSTER_SIZE");
    const positions=new Set(),active=new Map(),bench=new Map();
    const player=(pid)=>{const p=byPlayer.get(pid);ensure(p&&p.teamId===t.teamId&&!selected.has(pid),"PLAYER_DUPLICATE_OR_FOREIGN");selected.add(pid);return p;};
    const eligible=(p,pos)=>p.eligiblePositions.includes(pos)&&(pos>3||p.frontRowEligibility.includes(pos));
    for(const s of t.starters){const p=player(s.playerId);ensure(Number.isInteger(s.position)&&s.position>=1&&s.position<=15&&!positions.has(s.position)&&eligible(p,s.position),"STARTER_POSITION");positions.add(s.position);active.set(s.playerId,s.position);}
    for(const b of t.bench){const p=player(b.playerId);ensure(Array.isArray(b.eligiblePositions)&&b.eligiblePositions.length>0&&b.eligiblePositions.every(pos=>eligible(p,pos)),"BENCH_POSITION");bench.set(b.playerId,b.eligiblePositions);}
    let last=-1;
    for(const sub of t.plannedSubstitutions){
      ensure([1,2].includes(sub.period)&&Number.isSafeInteger(sub.notBeforeClockMs)&&sub.notBeforeClockMs>=0&&sub.notBeforeClockMs<=2400000,"SUBSTITUTION_CLOCK");
      const at=(sub.period-1)*2400001+sub.notBeforeClockMs;
      ensure(at>=last&&active.has(sub.outPlayerId)&&bench.has(sub.inPlayerId)&&bench.get(sub.inPlayerId).includes(active.get(sub.outPlayerId)),"SUBSTITUTION_PLAN");
      const pos=active.get(sub.outPlayerId);active.delete(sub.outPlayerId);bench.delete(sub.inPlayerId);active.set(sub.inPlayerId,pos);last=at;
    }
  }
  ensure(selected.size===46,"UNSELECTED_SNAPSHOT");
  return true;
}

function validateScoreLog(scope,teams,events){
  ensure([scope.universeId,scope.fixtureId].every(id)&&Number.isSafeInteger(scope.resultRevision)&&scope.resultRevision>=1&&Array.isArray(teams)&&teams.length===2&&new Set(teams).size===2&&teams.every(id)&&Array.isArray(events)&&events.length>0&&events.length<=10000,"LOG_SCOPE");
  const score=new Map(teams.map(t=>[t,0])),seen=new Map(),attempts=new Map(),conversions=new Set(),ends=new Set(),points={TRY:5,CONVERSION:2,PENALTY_GOAL:3,DROP_GOAL:3};
  let prev=null,terminal=false;
  for(let i=0;i<events.length;i++){
    const e=events[i],p=e.payload;
    ensure(!terminal&&e.universeId===scope.universeId&&e.fixtureId===scope.fixtureId&&e.resultRevision===scope.resultRevision&&e.sequence===i+1&&id(e.eventId)&&!seen.has(e.eventId),"EVENT_ID_SCOPE");
    ensure([1,2].includes(e.period)&&Number.isSafeInteger(e.clockMs)&&e.clockMs>=0&&e.clockMs<=3000000&&(!ends.has(e.period)||e.type==="MATCH_END"),"EVENT_CLOCK");
    ensure(Array.isArray(e.causeEventIds)&&new Set(e.causeEventIds).size===e.causeEventIds.length&&e.causeEventIds.every(k=>seen.has(k)),"EVENT_CAUSE");
    ensure(e.teamId===null||score.has(e.teamId),"EVENT_TEAM");
    for(const side of ["Before","After"]){const f=e["field"+side],pos=e["possession"+side],ball=e["ballStatus"+side];ensure(f&&[f.x,f.y].every(n=>Number.isInteger(n)&&n>=0&&n<=10000)&&["LIVE","DEAD","CONTESTED"].includes(ball)&&(pos===null||score.has(pos))&&(ball!=="LIVE"||pos!==null),"BALL_STATE");}
    if(prev){
      ensure((e.period===prev.period&&e.clockMs>=prev.clockMs)||(e.period===prev.period+1&&prev.type==="PERIOD_END"&&e.clockMs===0&&e.type==="RESTART"),"CLOCK_TRANSITION");
      if(e.period===prev.period)ensure(e.fieldBefore.x===prev.fieldAfter.x&&e.fieldBefore.y===prev.fieldAfter.y&&e.possessionBefore===prev.possessionAfter&&e.ballStatusBefore===prev.ballStatusAfter,"CHAIN_TRANSITION");
    }else ensure(e.period===1&&e.clockMs===0&&e.type==="RESTART","START_EVENT");
    ensure(p&&typeof p==="object"&&!Array.isArray(p),"EVENT_PAYLOAD");
    if(e.type==="SCORE"){
      ensure(score.has(e.teamId)&&Object.hasOwn(points,p.kind)&&points[p.kind]===p.points&&id(p.scorerId),"SCORE_PAYLOAD");
      if(p.kind==="CONVERSION"){const a=attempts.get(p.tryEventId),tr=seen.get(p.tryEventId);ensure(a&&a.success&&tr.teamId===e.teamId&&!conversions.has(p.tryEventId)&&e.causeEventIds.includes(a.eventId),"CONVERSION_LINK");conversions.add(p.tryEventId);}
      else ensure(p.tryEventId===null,"SCORE_TRY_REFERENCE");
      score.set(e.teamId,score.get(e.teamId)+p.points);
    }else if(e.type==="CONVERSION_ATTEMPT"){
      const tr=seen.get(p.tryEventId);
      ensure(tr&&tr.type==="SCORE"&&tr.payload.kind==="TRY"&&tr.teamId===e.teamId&&tr.period===e.period&&!attempts.has(p.tryEventId)&&typeof p.success==="boolean"&&id(p.kickerId)&&e.causeEventIds.includes(p.tryEventId),"ATTEMPT_LINK");
      attempts.set(p.tryEventId,{success:p.success,eventId:e.eventId});
    }else if(e.type==="PERIOD_END"){
      ensure(!ends.has(e.period)&&e.clockMs>=2400000&&e.ballStatusAfter==="DEAD"&&p.period===e.period,"PERIOD_END");
      for(const [k,tr] of seen)if(tr.type==="SCORE"&&tr.payload.kind==="TRY"&&tr.period===e.period)ensure(attempts.has(k)&&(!attempts.get(k).success||conversions.has(k)),"PENDING_CONVERSION");
      ends.add(e.period);
    }else if(e.type==="MATCH_END"){
      ensure(e.period===2&&ends.size===2&&prev?.type==="PERIOD_END"&&e.clockMs===prev.clockMs&&e.ballStatusAfter==="DEAD"&&p.status==="COMPLETED","MATCH_END");terminal=true;
    }else ensure(["RESTART","CARRY","PASS","KICK","TACKLE","RUCK","TURNOVER","SCRUM","LINEOUT","INFRINGEMENT","PENALTY_DECISION","STOPPAGE","SUBSTITUTION","SUBSTITUTION_SKIPPED"].includes(e.type),"UNSUPPORTED_EVENT");
    seen.set(e.eventId,e);prev=e;
  }
  ensure(terminal,"INCOMPLETE_LOG");
  return Object.fromEntries(score);
}

function createMemoryCAS(universeId,initialState){
  ensure(id(universeId),"INVALID_UNIVERSE");let data={revision:0,state:copyJSON(initialState),receipts:new Map()};
  function read(){return {revision:data.revision,state:copyJSON(data.state)};}
  function commit(command,requestHash,preparedState,fault="NONE"){
    ensure(command.universeId===universeId&&id(command.commandId)&&Number.isSafeInteger(command.expectedRevision)&&command.expectedRevision>=0&&/^[0-9a-f]{64}$/.test(requestHash)&&["NONE","BEFORE_COMMIT","AFTER_COMMIT"].includes(fault),"INVALID_COMMAND");
    const prior=data.receipts.get(command.commandId);
    if(prior)return prior.requestHash===requestHash?{kind:"REPLAY",receipt:copyJSON(prior)}:{kind:"IDEMPOTENCY_CONFLICT"};
    if(command.expectedRevision!==data.revision)return {kind:"STALE_REVISION"};
    const nextState=copyJSON(preparedState),receipt={universeId,commandId:command.commandId,requestHash,accepted:true,newRevision:data.revision+1,reasonCodes:[],resultRef:null};
    const nextReceipts=new Map(data.receipts);nextReceipts.set(command.commandId,receipt);
    if(fault==="BEFORE_COMMIT")throw Error("INJECTED_BEFORE");
    data={revision:receipt.newRevision,state:nextState,receipts:nextReceipts};
    if(fault==="AFTER_COMMIT")throw Error("INJECTED_AFTER");
    return {kind:"COMMITTED",receipt:copyJSON(receipt)};
  }
  return {read,commit};
}
export { validateSelection, validateScoreLog, createMemoryCAS };
