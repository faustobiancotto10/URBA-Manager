import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';
import {strike,flightPoint} from './match/place-kick.mjs';
test('V5 archive fixture still produces its recorded history',async()=>{
  const result=await simulateMatch(scenario(0,'territory',5));
  assert.equal(result.logHash,'46b6162c1c0cfa14a7e62a123edbc5aa88ea92ce5fe6ac8537b8c934c5a21cd3');
});
test('post flight crosses before a bounce, a ricochet reverses velocity',()=>{
  for(const sign of [-1,1]){
    const from={x:50+sign*25,y:28};
    const shot=strike(from,sign,{skill:{goalKicking:15,kicking:14},load:0},'CONVERSION',()=>.5);
    const cross=flightPoint(shot,from,shot.seconds),after=flightPoint(shot,from,shot.seconds+.2);
    assert.ok(cross.z>3&&Math.abs(cross.z-shot.land.z)<.01&&Math.abs(cross.y-35)<.01);
    assert.ok(sign*(after.x-cross.x)>2);
    assert.ok(shot.seconds<2);
    assert.ok(sign*(flightPoint({...shot,impact:'POST'},from,shot.seconds+.2).x-cross.x)<0);
  }
});
test('V6 confirms the same chronology with or without a playback track',async()=>{
  const m=scenario(0,'wide',6);
  const result=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(result.status,'COMPLETED');
  assert.equal(result.logHash,(await simulateMatch(m)).logHash);
  assert.equal(result.events.filter(e=>e.payload.kind==='TRY').length,result.events.filter(e=>e.type==='CONVERSION_ATTEMPT').length);
  assert.ok(result.segments.some(s=>s.samples.some(r=>r[1]>100||r[1]<0)));
});

import {plantFeet,buildAthlete,poseAt} from './playable/athlete.mjs';
test('stance locks to the pitch while the hip advances and the other foot travels',()=>{
  for(const speed of [1.4,3.6,7.9]){
    let prior,locked=0;
    const model=buildAthlete('runner',7);
    for(let i=0;i<150;i++){
      const steps=plantFeet(prior,i*speed/60,0,0,1/60,model);
      const pose=poseAt({steps,heading:0,speed,model,stride:steps.phase*Math.PI*2,action:'RUN',age:0});
      for(const [j,f] of steps.feet.entries()){
        const old=prior?.feet[j];
        const limb=pose.limbs[j];
        assert.ok([...limb.knee,...limb.toe].every(Number.isFinite));
        if(i>1&&f.contact&&old?.contact){
          locked++;
          assert.equal(f.x,old.x);
          assert.ok(Math.abs(steps.x+limb.toe[0]/12.82-old.x)<1e-6);
        }
      }
      prior=steps;
    }
    assert.ok(locked>55);
  }
});

import {referee} from './match/discipline.mjs';
test('team warning expires, second yellow sends off and dangerous contact can be red directly',()=>{
  const judge=referee();
  const call=(time,id,danger=0)=>judge({time,id,team:0,reason:'LATE_HANDS',danger});
  assert.equal(call(0,1).card,null);
  call(25000,2);
  assert.ok(call(50000,3).warning);
  assert.equal(call(70000,4).until,670000);
  assert.equal(call(690000,5).warning,false);
  assert.equal(call(710000,4,1).card,'RED');
  assert.equal(call(740000,6,2).card,'RED');
});
test('minutes and the tracked team exclude a player during a real sin bin',async()=>{
  const m=scenario(1,'territory',6);
  const result=await simulateMatch(m,{capture:true,continuous:true});
  let loss=0;
  for(const event of result.events){
    const {ruling}=event.payload;
    if(!ruling?.card)continue;
    const start=(event.period-1)*2400000+event.clockMs;
    loss+=Math.min(4800000,ruling.until??Infinity)-start;
    const track=result.segments.filter(s=>s.period===event.period).flatMap(s=>s.samples);
    const row=track.find(r=>r[6]===event.clockMs);
    assert.ok(row.slice(7,97).some((flag,i)=>i%3===2&&(flag&8192)));
  }
  assert.ok(loss>0);
  assert.equal(Math.round(Object.values(result.minutesPlayed).reduce((a,b)=>a+b,0)*60000),30*4800000-loss);
});

import {advantageDecision} from './match/discipline.mjs';
test('secure possession in space can suffice for scrum advantage but not for a penalty',()=>{
  assert.equal(advantageDecision('SCRUM',2,true,true,false),'OVER');
  assert.equal(advantageDecision('PENALTY',2,true,true,false),'PLAY');
  assert.equal(advantageDecision('PENALTY',2,false,true,true),'RETURN');
  assert.equal(advantageDecision('PENALTY',13,true,false,false),'OVER');
});
