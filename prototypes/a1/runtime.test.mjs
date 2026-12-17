import { test } from 'node:test';
import { validateSelection, validateScoreLog, createMemoryCAS } from './runtime.mjs';
function ensure(ok,reason){if(!ok)throw Error(reason);}

function fixtureSelection(){
  const scope={universeId:"u",fixtureId:"f",windowId:"w"},snapshots=[],teams=[];
  for(const teamId of ["home","away"]){const starters=[],bench=[];for(let i=1;i<=23;i++){const playerId=teamId+"-"+i,pos=i<=15?i:i-15;snapshots.push({...scope,teamId,playerId,snapshotRevision:0,eligiblePositions:[pos],frontRowEligibility:pos<=3?[pos]:[],availability:"AVAILABLE",allowedMinutes:100});if(i<=15)starters.push({playerId,position:pos});else bench.push({playerId,eligiblePositions:[pos]});}teams.push({teamId,fixtureId:scope.fixtureId,windowId:scope.windowId,selectionRevision:0,starters,bench,plannedSubstitutions:[]});}
  return {...scope,teams,snapshots};
}

// Artificial score/chain golden: all ball states are DEAD at midfield.
// Not a legal rugby match, a simulation result, or a sporting acceptance fixture.
function fixtureLog(){
  const scope={universeId:"u",fixtureId:"f",resultRevision:1},teams=["home","away"],events=[];
  function add(type,period,clockMs,teamId,payload,causeEventIds=[]){const eventId="e"+(events.length+1);events.push({...scope,eventId,sequence:events.length+1,type,period,clockMs,teamId,payload,causeEventIds,fieldBefore:{x:5000,y:5000},fieldAfter:{x:5000,y:5000},possessionBefore:null,possessionAfter:null,ballStatusBefore:"DEAD",ballStatusAfter:"DEAD"});return eventId;}
  add("RESTART",1,0,"home",{kind:"KICKOFF",teamId:"home"});const tr=add("SCORE",1,1000,"home",{kind:"TRY",points:5,scorerId:"home-1",tryEventId:null});const a=add("CONVERSION_ATTEMPT",1,2000,"home",{tryEventId:tr,success:true,kickerId:"home-2"},[tr]);add("SCORE",1,2000,"home",{kind:"CONVERSION",points:2,scorerId:"home-2",tryEventId:tr},[a]);add("PERIOD_END",1,2400000,null,{period:1});add("RESTART",2,0,"away",{kind:"KICKOFF",teamId:"away"});add("SCORE",2,1000,"away",{kind:"PENALTY_GOAL",points:3,scorerId:"away-2",tryEventId:null});add("PERIOD_END",2,2400000,null,{period:2});add("MATCH_END",2,2400000,null,{status:"COMPLETED"});return {scope,teams,events};
}

function eq(a,b){ensure(JSON.stringify(a)===JSON.stringify(b),"ASSERT_EQUAL: "+JSON.stringify([a,b]));}

function rejects(fn,reason){let err;try{fn();}catch(e){err=e;}ensure(err&&String(err.message).includes(reason),"EXPECTED_REJECTION "+reason+" got "+String(err));}

function tRoster(){eq(validateSelection(fixtureSelection()),true);}

function tDuplicate(){const f=fixtureSelection();f.teams[0].bench[0].playerId=f.teams[0].starters[0].playerId;rejects(()=>validateSelection(f),"PLAYER_DUPLICATE_OR_FOREIGN");}

function tFrontRow(){const f=fixtureSelection();f.snapshots[0].frontRowEligibility=[];rejects(()=>validateSelection(f),"STARTER_POSITION");}

function tAvailability(){const f=fixtureSelection();f.snapshots[0].availability="UNAVAILABLE";rejects(()=>validateSelection(f),"PLAYER_UNAVAILABLE");}

function tForeign(){const f=fixtureSelection();f.snapshots[0].universeId="other";rejects(()=>validateSelection(f),"SNAPSHOT_SCOPE");}

function tSub(){const f=fixtureSelection();f.teams[0].plannedSubstitutions=[{outPlayerId:"home-1",inPlayerId:"home-16",period:2,notBeforeClockMs:0}];eq(validateSelection(f),true);f.teams[0].plannedSubstitutions[0].inPlayerId="home-17";rejects(()=>validateSelection(f),"SUBSTITUTION_PLAN");}

function tScore(){const f=fixtureLog();eq(validateScoreLog(f.scope,f.teams,f.events),{home:7,away:3});}

function tPoints(){const f=fixtureLog();f.events[1].payload.points=50;rejects(()=>validateScoreLog(f.scope,f.teams,f.events),"SCORE_PAYLOAD");}

function tConversion(){const f=fixtureLog();f.events[3].teamId="away";rejects(()=>validateScoreLog(f.scope,f.teams,f.events),"CONVERSION_LINK");}

function tChain(){const f=fixtureLog();f.events[2].fieldBefore.x=123;rejects(()=>validateScoreLog(f.scope,f.teams,f.events),"CHAIN_TRANSITION");}

function tClock(){const f=fixtureLog();f.events[4].clockMs=2399999;rejects(()=>validateScoreLog(f.scope,f.teams,f.events),"PERIOD_END");}

function tIncomplete(){const f=fixtureLog();f.events.pop();rejects(()=>validateScoreLog(f.scope,f.teams,f.events),"INCOMPLETE_LOG");}

function tCause(){const f=fixtureLog();f.events[3].causeEventIds=["e9"];rejects(()=>validateScoreLog(f.scope,f.teams,f.events),"EVENT_CAUSE");}

function tCAS(){const s=createMemoryCAS("u",{count:0}),a={universeId:"u",commandId:"a",expectedRevision:0},b={...a,commandId:"b"},hash="a".repeat(64);const aRead=s.read(),bRead=s.read();eq(s.commit(a,hash,{count:aRead.state.count+1}).kind,"COMMITTED");eq(s.commit(b,hash,{count:bRead.state.count+1}).kind,"STALE_REVISION");eq(s.read(),{revision:1,state:{count:1}});eq(s.commit(a,hash,{count:99}).kind,"REPLAY");eq(s.commit(a,"b".repeat(64),{count:99}).kind,"IDEMPOTENCY_CONFLICT");}

function tCrash(){const s=createMemoryCAS("u",{count:0}),a={universeId:"u",commandId:"a",expectedRevision:0},hash="a".repeat(64);rejects(()=>s.commit(a,hash,{count:1},"BEFORE_COMMIT"),"INJECTED_BEFORE");eq(s.read(),{revision:0,state:{count:0}});rejects(()=>s.commit(a,hash,{count:1},"AFTER_COMMIT"),"INJECTED_AFTER");eq(s.read(),{revision:1,state:{count:1}});eq(s.commit(a,hash,{count:2}).receipt.newRevision,1);eq(s.read(),{revision:1,state:{count:1}});}

function tIsolation(){const s=createMemoryCAS("u",{count:0}),v=createMemoryCAS("v",{count:0}),state={count:1},hash="a".repeat(64);const a={universeId:"u",commandId:"a",expectedRevision:0};s.commit(a,hash,state);state.count=99;const read=s.read();read.state.count=98;eq(s.read(),{revision:1,state:{count:1}});eq(v.read(),{revision:0,state:{count:0}});rejects(()=>v.commit(a,hash,state),"INVALID_COMMAND");}

function tState(){const s=createMemoryCAS("u",{count:0}),a={universeId:"u",commandId:"a",expectedRevision:0};rejects(()=>s.commit(a,"a".repeat(64),{count:NaN}),"INVALID_STATE");eq(s.read(),{revision:0,state:{count:0}});}
test('tRoster', tRoster);
test('tDuplicate', tDuplicate);
test('tFrontRow', tFrontRow);
test('tAvailability', tAvailability);
test('tForeign', tForeign);
test('tSub', tSub);
test('artificial golden: score arithmetic only (not rugby legality)', tScore);
test('tPoints', tPoints);
test('tConversion', tConversion);
test('tChain', tChain);
test('tClock', tClock);
test('tIncomplete', tIncomplete);
test('tCause', tCause);
test('tCAS', tCAS);
test('tCrash', tCrash);
test('tIsolation', tIsolation);
test('tState', tState);
