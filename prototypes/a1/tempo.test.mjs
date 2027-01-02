import assert from 'node:assert/strict';
import test from 'node:test';
import {collect} from './diagnostics/tempo.mjs';
import {scenario} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';
import {withinPosts} from './match/spatial-laws.mjs';
import {moveAthlete} from './match/spatial.mjs';
import {poseAt,buildAthlete} from './playable/athlete.mjs';

test('V9 · both halves price the full distance and acute angle of a penalty',()=>{
  for(const sign of [-1,1]){
    const goal=sign>0?100:0;
    assert.ok(withinPosts(goal-35*sign,35,sign));
    assert.ok(!withinPosts(goal-35*sign,5,sign));
    assert.ok(!withinPosts(goal-6*sign,67,sign));
    assert.ok(withinPosts(goal-6*sign,37,sign));
  }
});
test('V9 · rest at mark and sprint decay do not depend on the renderer',()=>{
  const runner=()=>({tempo:true,build:buildAthlete('wing',14),x:1,y:24,vx:0,vy:0,speed:8.2,
    profile:{agility:14},brake:6,load:0,acceleration:6,sprint:0});
  const fresh=runner(),spent={...runner(),sprint:7};
  for(const a of [fresh,spent])for(let i=0;i<11;i++)moveAthlete(a,{x:65,y:24},1);
  assert.ok(fresh.vx>spent.vx+1);
  fresh.parking=true;
  for(let i=0;i<60;i++)moveAthlete(fresh,{x:22,y:26},.45);
  assert.ok(Math.hypot(fresh.x-22,fresh.y-26)<.11);
  assert.equal(Math.hypot(fresh.vx,fresh.vy),0);
});
test('V9 · hands descend to collect and move to opposite sides for a dummy pass',()=>{
  const body={heading:0,model:buildAthlete('half',9),age:.3,action:'RUN',stride:0,speed:0,carrier:true};
  const normal=poseAt(body),bent=poseAt({...body,scoop:1});
  assert.ok(bent.grip[1]>normal.grip[1]+12);
  assert.ok(bent.hip[1]>normal.hip[1]+5);
  const fake=sidePass=>poseAt({...body,action:'DUMMY_PASS',sidePass});
  assert.ok(fake(1).grip[1]-fake(-1).grip[1]>9);
});
test('V9 · replay parity, real retreat on contact and measured releases in a complete match',async()=>{
  const m=scenario(0,'wide',9);
  const r=await simulateMatch(m,{capture:true,continuous:true});
  const metrics={};
  collect(m,r,metrics);
  assert.equal(r.logHash,(await simulateMatch(m)).logHash);
  assert.ok(metrics.HALF_BASE>0&&metrics.scrumToBack>0);
  assert.ok(metrics.driveBackM.filter(d=>d>.5).length>metrics.dominant*.6);
  assert.ok(metrics.clean.filter(ms=>ms<=3000).length>metrics.clean.length*.65);
  assert.ok(metrics.counter.some(ms=>ms>3000));
  assert.ok(metrics.TRAIL_IN>0&&metrics.power>0);
  for(const s of r.segments){
    for(let i=1;i<s.samples.length;i++){
      const row=s.samples[i],prev=s.samples[i-1];
      for(let j=7;j<97;j+=3){
        if((row[j+2]|prev[j+2])&8192)continue;
        assert.ok(Math.hypot(row[j]-prev[j],row[j+1]-prev[j+1])<=1.9,'jump on '+row[6]);
      }
    }
  }
});

import {motionAt} from './playable/match-motion.mjs';
test('director seeks reconstruct local stride velocity even after skipping a reversal',()=>{
  const samples=[0,1.6,3.2,1.6,0].map((x,i)=>({
    playMs:i*200,clockMs:i*200,ball:{x,y:1,height:1},dots:[{number:9,x,y:1}]
  }));
  const motion={samples,step:.2,duration:.8};
  const back=motionAt(motion,.65).dots[0];
  assert.equal(back.vx,-8);
  assert.equal(back.vy,0);
  assert.equal(motionAt(motion,.05).dots[0].vx,8);
});
