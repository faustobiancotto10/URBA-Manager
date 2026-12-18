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
  const scores=[],tries=[],possession=[],margins=[],distinct=new Set(),directions=new Set(),interrupted={};
  for(let i=1;i<=100;i++){
    const f=makeMatch(seed(i)),r=await simulateMatch(f);
    if(r.status!=='COMPLETED'){const reason=r.diagnostics[0];interrupted[reason]=(interrupted[reason]??0)+1;continue}
    assert.deepEqual(run(f,r).score,r.score);
    scores.push(r.score.home+r.score.away);tries.push(sum(r.stats,'tries'));possession.push(r.stats.home.possessionMs/4800000);margins.push(Math.abs(r.score.home-r.score.away));distinct.add(r.score.home+'-'+r.score.away);
    for(const e of r.events.filter(e=>e.type==='SCORE'&&e.payload.kind==='TRY'))directions.add(e.teamId+'-'+e.period);
    assert.equal(sum(r.stats,'possessionMs'),4800000);
  }
  const describe=xs=>({min:Math.min(...xs),max:Math.max(...xs),mean:xs.reduce((a,b)=>a+b,0)/xs.length});
  console.log('MATCH_SMOKE_100',JSON.stringify({completed:scores.length,interrupted,distinctScores:distinct.size,points:describe(scores),tries:describe(tries),homePossession:describe(possession),margin:describe(margins)}));
  assert.equal(scores.length,100);assert.ok(distinct.size>10);assert.equal(directions.size,4);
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
