import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateSportSelection,validateSportLog} from './sport-validation.mjs';

const HALF=2400000;
function fixture(){
  const scope={universeId:'u',fixtureId:'f',windowId:'w'},snapshots=[],teams=[],snapshotRevisions={},selectionRevisions={};
  for(const teamId of ['home','away']){
    const starters=[],bench=[];
    for(let i=1;i<=23;i++){
      const playerId=teamId+'-'+i,pos=i<=15?i:i-15,snapshotRevision=i+10;
      snapshots.push({...scope,teamId,playerId,snapshotRevision,eligiblePositions:[pos],frontRowEligibility:pos<=3?[pos]:[],availability:'AVAILABLE',allowedMinutes:100});snapshotRevisions[playerId]=snapshotRevision;
      if(i<=15)starters.push({playerId,position:pos});else bench.push({playerId,eligiblePositions:[pos]});
    }
    selectionRevisions[teamId]=3;teams.push({teamId,fixtureId:'f',windowId:'w',selectionRevision:3,starters,bench,plannedSubstitutions:[]});
  }
  snapshots[0].allowedMinutes=2;
  teams[0].plannedSubstitutions=[{outPlayerId:'home-1',inPlayerId:'home-16',period:1,notBeforeClockMs:60000}];
  const input={...scope,teams,snapshots},pins={...scope,homeTeamId:'home',awayTeamId:'away',snapshotRevisions,selectionRevisions},logScope={universeId:'u',fixtureId:'f',resultRevision:1};
  const events=[];let period=1,x=5000,ball='DEAD',poss=null;
  function add(type,clockMs,teamId,payload,actorIds=[],causeEventIds=[],nextX=x,nextBall=ball,nextPoss=poss){
    const eventId='e'+(events.length+1);
    events.push({...logScope,eventId,sequence:events.length+1,phaseId:'phase-'+eventId,payloadVersion:1,type,period,clockMs,teamId,payload,actorIds,causeEventIds,fieldBefore:{x,y:5000},fieldAfter:{x:nextX,y:5000},ballStatusBefore:ball,ballStatusAfter:nextBall,possessionBefore:poss,possessionAfter:nextPoss});x=nextX;ball=nextBall;poss=nextPoss;return eventId;
  }
  function restart(ms,team,kind){return add('RESTART',ms,team,{kind,teamId:team},[],[],5000,'LIVE',team)}
  function carry(ms,actor,nextX=x){return add('CARRY',ms,poss,{actorId:actor,targetId:null,outcome:'RETAINED',metersDelta:(nextX-x)/100},[actor],[],nextX)}
  function tryScore(ms,actor,cause){return add('SCORE',ms,poss,{kind:'TRY',points:5,scorerId:actor,tryEventId:null},[actor],[cause],x,'DEAD',null)}
  function attempt(ms,team,actor,tr,success){const a=add('CONVERSION_ATTEMPT',ms,team,{tryEventId:tr,success,kickerId:actor},[actor],[tr]);if(success)add('SCORE',ms,team,{kind:'CONVERSION',points:2,scorerId:actor,tryEventId:tr},[actor],[a]);}
  function closePeriod(actor){for(let ms=120000;ms<HALF;ms+=30000)carry(ms,actor);add('STOPPAGE',HALF,null,{reason:'DEAD_BALL'},[],[],x,'DEAD',null);add('PERIOD_END',HALF,null,{period});}
  restart(0,'home','KICKOFF');carry(20000,'home-1',7500);const c=carry(60000,'home-1',10000),tr=tryScore(60000,'home-1',c);attempt(70000,'home','home-2',tr,true);
  add('SUBSTITUTION',70000,'home',{outPlayerId:'home-1',inPlayerId:'home-16',position:1},['home-1','home-16']);restart(80000,'away','SCORE_RESTART');
  add('TURNOVER',90000,'home',{fromTeamId:'away',toTeamId:'home',reason:'CONTACT_LOSS'},['home-16'],[],x,'LIVE','home');closePeriod('home-16');
  period=2;x=5000;restart(0,'away','KICKOFF');carry(20000,'away-1',7500);const c2=carry(60000,'away-1',10000),tr2=tryScore(60000,'away-1',c2);attempt(70000,'away','away-2',tr2,false);restart(80000,'home','SCORE_RESTART');closePeriod('home-16');add('MATCH_END',HALF,null,{status:'COMPLETED'});
  return {input,pins,logScope,events};
}
const run=f=>validateSportLog(f.input,f.pins,f.logScope,f.events);
const event=(f,type,kind)=>f.events.find(e=>e.type===type&&(!kind||e.payload.kind===kind));
function rejected(name,mutate,code){test(name,()=>{const f=fixture();mutate(f);assert.throws(()=>run(f),new RegExp(code));})}
test('synthetic sport golden: try, conversion success/failure, turnover, permanent replacement, periods and actual exposure',()=>{
  const f=fixture(),r=run(f);assert.equal(r.status,'COMPLETED');assert.deepEqual(r.score,{home:7,away:5});assert.equal(r.minutesPlayed['home-1'],70000/60000);assert.equal(r.minutesPlayed['home-16'],(2*HALF-70000)/60000);assert.equal(r.minutesPlayed['away-1'],80);assert.equal(r.minutesPlayed['home-23'],0);assert.equal(r.acceptedEvents,f.events.length);
  assert.deepEqual(run(f),r);for(const t of ['home','away'])assert.ok(Math.abs(Object.entries(r.minutesPlayed).filter(([k])=>k.startsWith(t+'-')).reduce((a,[,n])=>a+n,0)-1200)<1e-8);
});
rejected('ghost active actor',f=>{const e=event(f,'CARRY');e.payload.actorId='ghost';e.actorIds=['ghost']},'ACTOR_NOT_ACTIVE_TEAM');
rejected('rival scorer',f=>{const e=event(f,'SCORE','TRY');e.payload.scorerId='away-1';e.actorIds=['away-1']},'ACTOR_NOT_ACTIVE_TEAM');
rejected('unknown payload key',f=>event(f,'CARRY').payload.magic=true,'PAYLOAD_SHAPE');
rejected('unsupported discriminant',f=>event(f,'CARRY').type='MAUL','UNSUPPORTED_EVENT');
rejected('try with dead ball',f=>{const i=f.events.findIndex(e=>e.type==='SCORE');f.events[i-1].type='STOPPAGE';f.events[i-1].teamId=null;f.events[i-1].actorIds=[];f.events[i-1].payload={reason:'DEAD_BALL'};f.events[i-1].fieldBefore.x=7500;f.events[i-1].fieldAfter.x=7500;f.events[i-1].ballStatusAfter='DEAD';f.events[i-1].possessionAfter=null;f.events[i].fieldBefore.x=7500;f.events[i].fieldAfter.x=7500;f.events[i].ballStatusBefore='DEAD';f.events[i].possessionBefore=null},'SPORT_TRANSITION');
rejected('try at midfield',f=>{const i=f.events.findIndex(e=>e.type==='SCORE');f.events[i-1].fieldAfter.x=5000;f.events[i].fieldBefore.x=5000;f.events[i].fieldAfter.x=5000},'CARRY_KINEMATICS|TRY_CAUSE_OR_TERRITORY');
rejected('try at wrong end after halftime',f=>{const i=f.events.findIndex(e=>e.period===2&&e.type==='SCORE');f.events[i-1].fieldAfter.x=0;f.events[i].fieldBefore.x=0;f.events[i].fieldAfter.x=0},'CARRY_KINEMATICS|TRY_CAUSE_OR_TERRITORY');
rejected('duplicate bench position',f=>f.input.teams[0].bench[0].eligiblePositions=[1,1],'BENCH_POSITION');
rejected('duplicate starting position',f=>f.input.teams[0].starters[1].position=1,'STARTER_POSITION');
rejected('snapshot revision must be pinned independently',f=>delete f.pins.snapshotRevisions['home-1'],'REVISION_PINS');
rejected('selection revision is not snapshot revision',f=>f.pins.snapshotRevisions['home-1']=3,'SNAPSHOT_NOT_PINNED');
rejected('ineligible planned substitution',f=>f.input.teams[0].plannedSubstitutions[0].inPlayerId='home-17','PLAN_INELIGIBLE_OR_REENTRY');
rejected('reentry plan',f=>f.input.teams[0].plannedSubstitutions.push({outPlayerId:'home-16',inPlayerId:'home-1',period:2,notBeforeClockMs:0}),'PLAN_INELIGIBLE_OR_REENTRY');
rejected('ineligible executed substitution',f=>{const e=event(f,'SUBSTITUTION');e.payload.inPlayerId='home-17';e.actorIds=['home-1','home-17']},'CHANGE_INELIGIBLE_OR_REENTRY');
rejected('substitution while ball live',f=>{const e=event(f,'TURNOVER');e.type='SUBSTITUTION';e.payload={outPlayerId:'home-16',inPlayerId:'home-1',position:1};e.actorIds=['home-16','home-1']},'SPORT_TRANSITION');
rejected('retired actor cannot carry',f=>{const e=f.events.find(e=>e.type==='CARRY'&&e.payload.actorId==='home-16');e.payload.actorId='home-1';e.actorIds=['home-1']},'ACTOR_NOT_ACTIVE_TEAM');
rejected('conversion scorer not the kicker',f=>{const e=event(f,'SCORE','CONVERSION');e.payload.scorerId='home-3';e.actorIds=['home-3']},'CONVERSION_LINK');
rejected('try cause must point to carry',f=>event(f,'SCORE','TRY').causeEventIds=[],'TRY_CAUSE_OR_TERRITORY');
rejected('implicit possession switch',f=>event(f,'CARRY').possessionAfter='away','SPORT_TRANSITION');
rejected('score restart by wrong team',f=>{const e=f.events.find(e=>e.type==='RESTART'&&e.payload.kind==='SCORE_RESTART');e.teamId='home';e.payload.teamId='home';e.possessionAfter='home'},'SCORE_RESTART');
test('insufficient minutes without replacement: no confirmed result',()=>{const f=fixture();f.input.teams[0].plannedSubstitutions=[];const r=run(f);assert.equal(r.status,'INTERRUPTED');assert.equal(r.score,null);assert.match(r.diagnostics[0],/NOMINAL_MINUTES_LIMIT/)});
test('incoming cap may be feasible with delayed nominal change',()=>{const f=fixture();f.input.snapshots[0].allowedMinutes=70;f.input.snapshots[15].allowedMinutes=20;assert.deepEqual(validateSportSelection(f.input,f.pins).nominalShortfalls,[]);assert.match(run(f).diagnostics[0],/ACTUAL_MINUTES_LIMIT/)});
test('dead-ball delay exceeds cap even with feasible plan',()=>{const f=fixture();f.input.snapshots[0].allowedMinutes=1;assert.deepEqual(validateSportSelection(f.input,f.pins).nominalShortfalls,[]);const r=run(f);assert.equal(r.status,'INTERRUPTED');assert.equal(r.score,null);assert.match(r.diagnostics[0],/ACTUAL_MINUTES_LIMIT/)});
test('no terminal means no result',()=>{const f=fixture();f.events.pop();assert.deepEqual(run(f).diagnostics,['INCOMPLETE_LOG']);assert.equal(run(f).score,null)});
test('overtime with live ball followed by legal dead-ball closure',()=>{const f=fixture();for(const e of f.events)if(e.period===2&&e.clockMs===HALF)e.clockMs+=1000;const r=run(f);assert.equal(r.status,'COMPLETED');assert.equal(r.minutesPlayed['away-1'],80+1/60)});
rejected('period end while live is invalid',f=>{const i=f.events.findIndex(e=>e.type==='STOPPAGE');const e=f.events[i];e.type='PERIOD_END';e.payload={period:1};e.ballStatusAfter='LIVE';e.possessionAfter='home'},'SPORT_TRANSITION');
