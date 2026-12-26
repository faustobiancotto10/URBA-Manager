import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateMatch} from './match/engine.mjs';
import {finishChoice,timing} from './match/world.mjs';
import {setup} from './diagnostics/balance.mjs';
import {matchPriorWeight,seniorProjection} from './players/rugby-profile.mjs';

test('XV15 reserves the dive for a closing defender or immediate pressure',()=>{
  const run={speed:7,forward:6,range:.65,gap:3,edge:11,balance:13};
  assert.equal(finishChoice(run),'DIVE'); // original XV14
  for(const [style,options] of Object.entries({
    RUN_IN:{projected:4},PRESSURE_DIVE:{projected:1},DIVE:{projected:2},
    PLACE:{projected:9,speed:1},SLIDE:{projected:4,balance:9},
    CORNER:{projected:1,edge:.8},REACH:{projected:1,contact:true},
    CONTACT:{projected:1,contact:true,range:-.3},LOOSE:{projected:1,loose:true},
    CENTRE:{projected:6,centred:true}
  }))assert.equal(finishChoice({...run,...options}),style);
});

test('XV15 attenuates the common prior while preserving development, academy and saves',()=>{
  const base={origin:'SYNTHETIC_ADULT',attributes:{carry:15,passing:13,ruck:14,defense:14,kicking:15,goalKicking:17}};
  const trained={...base,attributes:{...base.attributes,carry:16}};
  const project=p=>seniorProjection(p,2,matchPriorWeight);
  assert.equal(project(trained).attributes.carry-project(base).attributes.carry,1);
  assert.equal(base.attributes.carry,15);
  assert.ok(project(base).attributes.carry<seniorProjection(base,2).attributes.carry);
  const youth={...base,origin:'ACADEMY_GRADUATE'};
  assert.equal(project(youth),youth);
});

test('a temporary front-row specialist returns before the scheduled change at the same stoppage',async()=>{
  const result=await simulateMatch(setup(144,14));
  assert.equal(result.status,'COMPLETED');
  const subs=result.events.filter(e=>e.type==='SUBSTITUTION');
  assert.ok(subs.some(e=>e.payload.reason==='FRONT_RETURN'&&subs.some(s=>
    s.sequence>e.sequence&&s.period===e.period&&s.clockMs===e.clockMs&&
    s.payload.inPlayerId===e.payload.outPlayerId)));
});

test('XV15 validates a coached fixture with live in-goal motion',async()=>{
  const m=setup(0,15,'coached');
  const result=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(result.status,'COMPLETED');
  assert.equal(result.events.at(-1).type,'MATCH_END');
  assert.ok(result.segments.some(s=>Object.keys(s.motion??{}).length));
  const tries=result.events.filter(e=>e.type==='SCORE'&&e.payload.kind==='TRY');
  assert.ok(tries.length);
  for(const {payload:p} of tries)assert.equal(p.tick-p.begin,timing[p.finish]);
});

test('a territorial kick just inside touch keeps its bounce in play after rounding',async()=>{
  const result=await simulateMatch(setup(126,14,'coached'));
  assert.equal(result.status,'COMPLETED');
  assert.ok(result.events.some(e=>e.type==='KICK'&&e.payload.bounce?.y===.01&&e.payload.to.y===0));
});
