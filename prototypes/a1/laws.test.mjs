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
