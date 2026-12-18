import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simulateMatch} from './match/engine.mjs';
import {makeMatch} from './match/fixture.mjs';
import {validateSportLog} from './sport-validation.mjs';
import {canonicalHash} from './deterministic.ts';
import {confirmFixture,initialState,reconstruct} from './integration/confirm.mjs';
import {manifest,initial} from './integration/fixture.mjs';
import {initialEnvelope,prepareCommand,prepareNext,classify,verifyEnvelope} from './persistence/envelope.mjs';
const seed=i=>i.toString(16).padStart(32,'0');
const scope=f=>({universeId:f.input.universeId,fixtureId:f.input.fixtureId,resultRevision:f.resultRevision});
const run=(f,r)=>validateSportLog(f.input,f.pins,scope(f),r.events);
const sum=(o,k)=>Object.values(o).reduce((a,b)=>a+b[k],0);
test('seeded match, identical log/hash, unchanged input, explicit scope',async()=>{
  const f=makeMatch(),before=structuredClone(f),r=await simulateMatch(f);
  assert.equal(r.status,'COMPLETED');assert.deepEqual(await simulateMatch(f),r);assert.deepEqual(f,before);assert.equal(r.logHash,await canonicalHash(r.events));assert.equal(r.inputHash,await canonicalHash(f));assert.deepEqual(run(f,r).score,r.score);
  console.log('MATCH_EXAMPLE',JSON.stringify({seed:f.seed,score:r.score,stats:r.stats,logHash:r.logHash,events:r.events.length}));
  assert.equal(sum(r.stats,'possessionMs'),4800000);
  for(const t of ['home','away']){
    assert.equal(r.minutesPlayed[t+'-1']+r.minutesPlayed[t+'-16'],80);
    assert.equal(r.minutesPlayed[t+'-23'],0);
    assert.ok(Math.abs(Object.entries(r.minutesPlayed).filter(([id])=>id.startsWith(t+'-')).reduce((a,[,n])=>a+n,0)-1200)<1e-8);
  }
  assert.equal(r.events.filter(e=>e.type==='SUBSTITUTION').length,2);
  assert.equal(r.events.filter(e=>e.type==='PERIOD_END').length,2);
  assert.equal(r.events.at(-1).type,'MATCH_END');
  for(const e of r.events.filter(e=>e.type==='SCORE'&&e.payload.kind==='TRY'))assert.equal(e.fieldBefore.x,(e.teamId==='home')===(e.period===1)?10000:0);
  assert.ok(r.events.some(e=>e.type==='PASS'));
});
test('different fixture revision separates stream and event identities',async()=>{
  const f=makeMatch(),r=await simulateMatch(f),g={...f,resultRevision:2},s=await simulateMatch(g);
  assert.notEqual(r.logHash,s.logHash);assert.notEqual(r.events[0].eventId,s.events[0].eventId);assert.notDeepEqual(r.stats,s.stats);
});
test('invalid seed, attributes and tactic values reject',async()=>{
  await assert.rejects(simulateMatch(makeMatch('bad')),/INVALID_SEED_SCOPE/);
  const f=makeMatch();f.input.snapshots[0].attributes.carry=99;await assert.rejects(simulateMatch(f),/MATCH_ATTRIBUTES/);
  const g=makeMatch();g.tactics.home.width=-1;await assert.rejects(simulateMatch(g),/MATCH_TACTICS/);
});
test('reject impossible movement, forged metres, actors and unrecognized transfer',async()=>{
  const f=makeMatch(),r=await simulateMatch(f);
  for(const mutate of [
    e=>{e.payload.metersDelta+=1},
    e=>{e.fieldAfter.y=9000},
    e=>{e.payload.actorId='ghost';e.actorIds=['ghost']},
  ]){
    const events=structuredClone(r.events);mutate(events.find(e=>e.type==='CARRY'));assert.throws(()=>run(f,{events}),/CARRY_KINEMATICS|ACTOR_NOT_ACTIVE_TEAM/);
  }
  const events=structuredClone(r.events);events.find(e=>e.type==='TURNOVER').payload.reason='MAGIC';assert.throws(()=>run(f,{events}),/TURNOVER_PAYLOAD/);
  const p=structuredClone(r.events);p.find(e=>e.type==='PASS').payload.targetId='ghost';assert.throws(()=>run(f,{events:p}),/ACTOR_NOT_ACTIVE_TEAM/);
});
test('unavailable minutes interrupt without terminal or score',async()=>{
  const f=makeMatch();f.input.snapshots.find(p=>p.playerId==='home-2').allowedMinutes=1;
  const r=await simulateMatch(f);assert.equal(r.status,'INTERRUPTED');assert.equal(r.score,null);assert.equal(r.stats,null);assert.match(r.diagnostics[0],/NOMINAL_MINUTES_LIMIT/);assert.ok(!r.events.some(e=>e.type==='MATCH_END'));assert.equal(run(f,r).status,'INTERRUPTED');
});
test('late dead-ball opportunity interrupts otherwise nominally feasible plan',async()=>{
  const f=makeMatch();f.input.teams[0].plannedSubstitutions[0].notBeforeClockMs=20000;f.input.snapshots[0].allowedMinutes=20/60;
  const r=await simulateMatch(f);assert.equal(r.status,'INTERRUPTED');assert.equal(r.score,null);assert.match(r.diagnostics[0],/ACTUAL_MINUTES_LIMIT/);
});
test('generated log confirms once, reconstructs table and exposure, replay and duplicate blocked',async()=>{
  const f=makeMatch(),r=await simulateMatch(f),pinned={input:f.input,pins:f.pins,resultRevision:f.resultRevision};
  const b=await initialEnvelope(manifest,'u',initial(initialState('u',[pinned])));
  const c={universeId:'u',commandId:'match-confirm',expectedRevision:0,type:'CONFIRM_FIXTURE',payload:{fixtureId:'f',resultRevision:1,log:r.events}};
  const p=await prepareCommand(c),n=await prepareNext(b,p,confirmFixture(b,c),manifest),e=n.envelope;
  assert.equal(n.receipt.accepted,true);assert.equal(e.revision,1);assert.deepEqual(e.state.results[0].score,r.score);
  assert.equal(e.state.table.home.points,r.score.home>r.score.away?4:r.score.home===r.score.away?2:0);
  assert.equal(e.state.table.home.played,1);assert.equal(e.state.table.away.played,1);
  for(const [id,m] of Object.entries(r.minutesPlayed))assert.equal(e.state.exposureMs[id],Math.round(m*60000));
  assert.deepEqual(reconstruct(e.state,'u',e.log),{results:e.state.results,table:e.state.table,exposureMs:e.state.exposureMs});
  assert.equal(classify(e,p).kind,'REPLAY');assert.deepEqual(confirmFixture(e,{...c,commandId:'duplicate',expectedRevision:1}),{accepted:false,reasonCodes:['FIXTURE_ALREADY_CONFIRMED']});assert.deepEqual(await verifyEnvelope(e,manifest,'u'),e);
  const broken=structuredClone(c);broken.payload.log.find(x=>x.type==='CARRY').payload.metersDelta+=2;
  assert.deepEqual(confirmFixture(b,broken),{accepted:false,reasonCodes:['INVALID_SPORT_LOG']});
  const incomplete=structuredClone(c);incomplete.payload.log.pop();assert.deepEqual(confirmFixture(b,incomplete),{accepted:false,reasonCodes:['INTERRUPTED_SPORT_LOG']});
});
test('100 fixed seed smoke: distribution, both directions and integrity; not calibration',async()=>{
  const scores=[],tries=[],possession=[],margins=[],kicks=[],penalties=[],phases=[],scrums=[],lineouts=[],distinct=new Set(),directions=new Set(),interrupted={};
  for(let i=1;i<=100;i++){
    const f=makeMatch(seed(i)),r=await simulateMatch(f);
    if(r.status!=='COMPLETED'){const reason=r.diagnostics[0];interrupted[reason]=(interrupted[reason]??0)+1;continue}
    assert.deepEqual(run(f,r).score,r.score);
    scrums.push(sum(r.stats,'scrumsWon'));lineouts.push(sum(r.stats,'lineoutsWon'));kicks.push(sum(r.stats,'kicks'));penalties.push(sum(r.stats,'penalties'));phases.push(sum(r.stats,'phases'));scores.push(r.score.home+r.score.away);tries.push(sum(r.stats,'tries'));possession.push(r.stats.home.possessionMs/4800000);margins.push(Math.abs(r.score.home-r.score.away));distinct.add(r.score.home+'-'+r.score.away);
    for(const e of r.events.filter(e=>e.type==='SCORE'&&e.payload.kind==='TRY'))directions.add(e.teamId+'-'+e.period);
    assert.equal(sum(r.stats,'possessionMs'),4800000);
  }
  const describe=xs=>({min:Math.min(...xs),max:Math.max(...xs),mean:xs.reduce((a,b)=>a+b,0)/xs.length});
  console.log('MATCH_SMOKE_100',JSON.stringify({completed:scores.length,interrupted,distinctScores:distinct.size,points:describe(scores),tries:describe(tries),homePossession:describe(possession),margin:describe(margins),kicks:describe(kicks),penalties:describe(penalties),phases:describe(phases),scrums:describe(scrums),lineouts:describe(lineouts)}));
  assert.equal(scores.length,100);assert.ok(distinct.size>10);assert.equal(directions.size,4);assert.ok(kicks.some(x=>x>0)&&penalties.some(x=>x>0)&&scrums.some(x=>x>0)&&lineouts.some(x=>x>0));
});
test('paired seeds: width changes pass choice, carry skill changes metres',async()=>{
  let narrow=0,wide=0,weak=0,strong=0;
  for(let i=1;i<=20;i++){
    const a=makeMatch(seed(i)),b=structuredClone(a);a.tactics.home.width=0;b.tactics.home.width=1;
    narrow+=(await simulateMatch(a)).stats.home.passes;wide+=(await simulateMatch(b)).stats.home.passes;
    const c=makeMatch(seed(i)),d=structuredClone(c);
    for(const p of c.input.snapshots.filter(p=>p.teamId==='home'))p.attributes.carry=3;
    for(const p of d.input.snapshots.filter(p=>p.teamId==='home'))p.attributes.carry=19;
    weak+=(await simulateMatch(c)).stats.home.meters;strong+=(await simulateMatch(d)).stats.home.meters;
  }
  console.log('MATCH_SENSITIVITY_20',JSON.stringify({narrow,wide,weak,strong}));
  assert.ok(wide>narrow);assert.ok(strong>weak);
});

test('strict profile is pinned; no downgrade, broken carrier, phase or predecessor',async()=>{
 const f=makeMatch(),r=await simulateMatch(f);
 const cases=[
  [e=>{const a=e.find(x=>x.type==='PASS');const id=f.input.teams.find(t=>t.teamId===a.teamId).starters.find(p=>!a.actorIds.includes(p.playerId)).playerId;a.payload.targetId=id;a.actorIds[1]=id},/CARRIER_CONTINUITY|ACTOR_NOT_ACTIVE_TEAM/],
  [e=>{const a=e.find(x=>x.type==='TURNOVER');const id=f.input.teams.find(t=>t.teamId===a.teamId).starters.find(p=>!a.actorIds.includes(p.playerId)).playerId;a.actorIds=[id]},/CARRIER_CONTINUITY|ACTOR_NOT_ACTIVE_TEAM/],
  [e=>{e[1].phaseId='phase-constant'},/PHASE_ID/],
  [e=>{e[1].causeEventIds=[]},/CAUSAL_PREDECESSOR/],
  [e=>{e[0].payloadVersion=1},/EVENT_SCOPE/],
  [e=>{const a=e.find(x=>x.type==='RUCK');a.payload.retainedByTeamId='ghost'},/RUCK_PAYLOAD/],
  [e=>{const a=e.find(x=>x.type==='KICK');a.payload.metersDelta+=2},/KICK_KINEMATICS/]
 ];
 for(const [mutate,reason] of cases){const e=structuredClone(r.events);mutate(e);assert.throws(()=>run(f,{events:e}),reason)}
 const g=structuredClone(f);delete g.input.sportProfile;assert.throws(()=>run(g,r),/SPORT_PROFILE/);
 const h=structuredClone(f);delete h.input.sportProfile;delete h.pins.sportProfile;assert.throws(()=>run(h,r),/EVENT_SCOPE/);
});
test('halftime and final due substitutions resolved explicitly',async()=>{
 const f=makeMatch();f.input.teams[0].plannedSubstitutions[0].period=2;f.input.teams[0].plannedSubstitutions[0].notBeforeClockMs=0;
 f.input.teams[1].plannedSubstitutions[0].period=2;f.input.teams[1].plannedSubstitutions[0].notBeforeClockMs=2400000;
 const r=await simulateMatch(f);assert.equal(r.status,'COMPLETED');
 const h=r.events.find(e=>e.type==='SUBSTITUTION'&&e.teamId==='home'),a=r.events.find(e=>e.type==='SUBSTITUTION'&&e.teamId==='away');
 assert.equal(h.period,1);assert.equal(h.clockMs,2400000);assert.equal(a.period,2);assert.equal(a.clockMs,2400000);
 assert.equal(r.minutesPlayed['home-1'],40);assert.equal(r.minutesPlayed['home-16'],40);assert.equal(r.minutesPlayed['away-16'],0);
 const e=r.events.filter(x=>x.eventId!==a.eventId).map((x,i,arr)=>({...x,sequence:i+1,causeEventIds:i?[arr[i-1].eventId]:[]}));
 assert.throws(()=>run(f,{events:e}),/MISSED_PLANNED_CHANGE/);
});
test('prestart empty log is an explicit interruption, never a result',async()=>{
 const f=makeMatch();f.input.snapshots.find(p=>p.playerId==='home-2').allowedMinutes=1;
 const r=await simulateMatch(f);assert.equal(r.events.length,0);assert.equal(r.score,null);assert.equal(run(f,r).status,'INTERRUPTED');
 const b=await initialEnvelope(manifest,'u',initial(initialState('u',[{input:f.input,pins:f.pins,resultRevision:1}])));
 assert.deepEqual(confirmFixture(b,{universeId:'u',commandId:'no-match',expectedRevision:0,type:'CONFIRM_FIXTURE',payload:{fixtureId:'f',resultRevision:1,log:[]}}),{accepted:false,reasonCodes:['INTERRUPTED_SPORT_LOG']});
});
test('kick bias changes kicks on paired seeds',async()=>{
 let low=0,high=0;
 for(let i=1;i<=20;i++){const f=makeMatch(seed(i)),g=structuredClone(f);f.tactics.home.kickBias=0;g.tactics.home.kickBias=1;low+=(await simulateMatch(f)).stats.home.kicks;high+=(await simulateMatch(g)).stats.home.kicks}
 console.log('MATCH_KICK_SENSITIVITY',JSON.stringify({low,high}));assert.ok(high>low);
});

test('formation awards and penalty decisions cannot be forged',async()=>{
 let formations=0,goals=0;
 for(let i=1;i<=12;i++){
   const f=makeMatch(seed(i)),r=await simulateMatch(f);
   const formation=r.events.find(e=>['SCRUM','LINEOUT'].includes(e.type));
   if(formation){formations++;const log=structuredClone(r.events);const a=log.find(e=>e.eventId===formation.eventId);a.payload.feedTeamId=a.payload.feedTeamId==='home'?'away':'home';assert.throws(()=>run(f,{events:log}),/FORMATION_PAYLOAD/)}
   const goal=r.events.find(e=>e.type==='SCORE'&&e.payload.kind==='PENALTY_GOAL');
   if(goal){goals++;const log=structuredClone(r.events);log.find(e=>e.eventId===goal.eventId).payload.points=5;assert.throws(()=>run(f,{events:log}),/PENALTY_GOAL_LINK/)}
 }
 assert.ok(formations>0&&goals>0);
});

test('out-of-development synthetic seeds 101..200: descriptive score benchmark',async()=>{
 const totals=[],margins=[],tries=[],kicks=[],penalties=[],homePossession=[];let interrupted=0;
 for(let i=101;i<=200;i++){
   const f=makeMatch(seed(i)),r=await simulateMatch(f);
   if(r.status!=='COMPLETED'){interrupted++;continue}
   assert.deepEqual(run(f,r).score,r.score);
   totals.push(r.score.home+r.score.away);margins.push(Math.abs(r.score.home-r.score.away));tries.push(sum(r.stats,'tries'));kicks.push(sum(r.stats,'kicks'));penalties.push(sum(r.stats,'penalties'));homePossession.push(r.stats.home.possessionMs/4800000);
 }
 const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const describe=a=>{const mean=avg(a),s=[...a].sort((x,y)=>x-y),q=p=>{const i=(s.length-1)*p,j=Math.floor(i);return s[j]+(s[Math.min(j+1,s.length-1)]-s[j])*(i-j)};return {mean,sd:Math.sqrt(avg(a.map(x=>(x-mean)**2))),p10:q(.1),median:q(.5),p90:q(.9),min:s[0],max:s.at(-1)}};
 console.log('MATCH_HOLDOUT_100',JSON.stringify({completed:totals.length,interrupted,points:describe(totals),margin:describe(margins),tries:describe(tries),kicks:describe(kicks),penalties:describe(penalties),homePossession:describe(homePossession),narrow:margins.filter(x=>x>=1&&x<=7).length,draws:margins.filter(x=>x===0).length,bigMargins:margins.filter(x=>x>=30).length}));
 assert.equal(totals.length,100);
 // Descriptive comparison only. No empirical validity gate or forced target.
});
