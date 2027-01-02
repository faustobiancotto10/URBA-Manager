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

import {advantageDecision,tackleRisk} from './match/discipline.mjs';
import {penaltyRead} from './match/continuity.mjs';
import {officiate} from './playable/match-motion.mjs';
import {moves} from './players/rugby-profile.mjs';
import {TACTICS} from './career/career.mjs';

test('secure possession in space can suffice for scrum advantage but not for a penalty',()=>{
  assert.equal(advantageDecision('SCRUM',2,true,true,false),'OVER');
  assert.equal(advantageDecision('PENALTY',2,true,true,false),'PLAY');
  assert.equal(advantageDecision('PENALTY',2,false,true,true),'RETURN');
  assert.equal(advantageDecision('PENALTY',13,true,false,false),'OVER');
  assert.equal(advantageDecision('PENALTY',9,true,false,false,true),'OVER');
  assert.equal(advantageDecision('PENALTY',14,false,false,false,true),'OVER');
  assert.equal(advantageDecision('SCRUM',0,true,true,false,true),'OVER');
});

test('V6 published archive fixture still produces its recorded hash',async()=>{
  const result=await simulateMatch(scenario(0,'territory',6));
  assert.equal(result.logHash,'571f39f9054122e6cb5936f30a745eda06262aeac07795fdfdbf7e2699647afe');
});

test('V7 published archive fixture still produces its recorded hash',async()=>{
  const result=await simulateMatch(scenario(0,'territory',7));
  assert.equal(result.logHash,'2f43b475f1c063a688c5aac26125168cb116553f5293ace21ea962a36cf78607');
});

test('V7 determinism, continuous track parity, and officiating with touch judges',async()=>{
  const m=scenario(0,'wide',7);
  const result=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(result.status,'COMPLETED');
  assert.equal(result.logHash,(await simulateMatch(m)).logHash);
  assert.equal(result.events.filter(e=>e.payload.kind==='TRY').length,result.events.filter(e=>e.type==='CONVERSION_ATTEMPT').length);
  const frames=result.events.map(e=>({period:e.period,clockMs:e.clockMs,teamId:e.teamId,events:[{...e.payload,type:e.type,teamId:e.teamId,actorIds:e.actorIds}]}));
  officiate(result.segments,frames,m.input.teams);
  assert.ok(result.segments.every(s=>s.officials?.length===s.samples.length&&s.assistants?.length===s.samples.length));
  assert.ok(result.segments.some(s=>s.assistants.some(pair=>pair.some(a=>a.signal==='FLAG_UP'))));
});

test('forced place-kick impacts cover block, post, crossbar, short and wide in both directions',()=>{
  const kicker={skill:{goalKicking:14,kicking:14},load:0};
  for(const sign of [-1,1]){
    const from={x:50+sign*22,y:35};
    const blocked=strike(from,sign,kicker,'CONVERSION',()=>.5,true);
    assert.equal(blocked.impact,'BLOCK');
    assert.equal(blocked.land.z,0);
    assert.ok(sign*(flightPoint(blocked,from,.35).x-from.x)<sign*blocked.velocity.x*.35);

    const shortShot=strike({x:50-sign*25,y:35},sign,{skill:{goalKicking:6,kicking:4},load:.6},'PENALTY',()=>0);
    assert.equal(shortShot.impact,'SHORT');
    assert.equal(shortShot.land.z,0);

    const base=strike(from,sign,kicker,'PENALTY',()=>.5);
    const postShot={...base,impact:'POST',land:{...base.land,y:37.8},velocity:{...base.velocity,y:(37.8-from.y)/base.seconds}};
    const post=flightPoint(postShot,from,base.seconds+.25);
    const bar=flightPoint({...base,impact:'BAR',land:{...base.land,z:3}},from,base.seconds+.25);
    assert.ok(sign*(post.x-base.land.x)<0&&post.y>37.8);
    assert.ok(sign*(bar.x-base.land.x)<0);
  }
});

test('locomotion handles braking, sharp turns, diagonal backpedal, slot binds and all skills cleanly',()=>{
  const model=buildAthlete('agile',12);
  let prior=null;
  // Sprint, brake, sharp pivot, then diagonal backpedal
  const path=[
    ...Array.from({length:25},(_,i)=>({x:i*.12,y:0,a:0})),
    ...Array.from({length:15},(_,i)=>({x:3+i*.03,y:i*.04,a:Math.PI*.35})),
    ...Array.from({length:20},(_,i)=>({x:3.45-i*.05,y:.6+i*.05,a:0}))
  ];
  for(const step of path){
    const steps=plantFeet(prior,step.x,step.y,step.a,1/60,model);
    const pose=poseAt({steps,heading:step.a,speed:3.5,model,stride:steps.phase*Math.PI*2,action:'RUN',age:.2,slot:12,braceMix:0});
    assert.ok([...pose.hip,...pose.neck,...pose.head,...pose.grip].every(Number.isFinite));
    for(const limb of pose.limbs)assert.ok([...limb.knee,...limb.toe,...limb.elbow,...limb.hand].every(Number.isFinite));
    prior=steps;
  }
  const front=poseAt({heading:0,speed:0,stride:0,action:'SCRUM',age:.2,model:buildAthlete('p1',1),slot:1});
  const lock=poseAt({heading:0,speed:0,stride:0,action:'SCRUM',age:.2,model:buildAthlete('p4',4),slot:4});
  assert.notDeepEqual(front.limbs[0].hand,lock.limbs[0].hand);
  const actions=[...Object.keys(moves),'FALL','WRONG','CLIP','MISS','LIFT','MAUL','CATCH'];
  for(const action of actions){
    const p=poseAt({heading:0,speed:5,stride:1,action,age:.3,carrier:true,model,slot:11,catchHeight:action==='CATCH'?2.1:1,catchSide:.6,offloadReady:.5});
    assert.ok([...p.hip,...p.head,...p.grip].every(Number.isFinite),action);
  }
});

test('yellow card spans halftime cleanly and V7 discipline separates penalty, yellow and red',()=>{
  const judge=referee();
  const call=judge({team:0,id:'p7',reason:'HIGH_TACKLE',time:2160000,danger:1});
  assert.equal(call.card,'YELLOW');
  assert.equal(call.until,2760000); // 36:00 -> 46:00 across 40:00 halftime
  const carrier={x:50,y:35,vx:5,vy:2};
  const moderate={x:50.6,y:36,vx:-3,vy:0,load:0,skill:{defense:10},profile:{decisions:10}};
  const high={x:50.6,y:36,vx:-6,vy:-1.5,load:.2,skill:{defense:8},profile:{decisions:8}};
  assert.equal(tackleRisk(carrier,moderate,1,false,()=>0,true).danger,0);
  assert.equal(tackleRisk(carrier,high,1,false,()=>0,true).danger,2);
  assert.equal(tackleRisk(carrier,high,1,true,()=>0,true).danger,1);
  const k={slot:10,skill:{goalKicking:15,ruck:10},load:0,down:0,x:72,y:35};
  const closeOpts={point:{x:72,y:35},sign:1,kicker:k,score:0,left:1500,tactic:TACTICS.balanced,attack:[k],defence:[],history:{lines:2,throws:3,drive:0,tick:10},v7:true};
  assert.equal(penaltyRead(closeOpts),'GOAL');
  assert.notEqual(penaltyRead({...closeOpts,score:-5,left:120}),'GOAL');
});

test('V8 determinism, continuous track parity, and balanced sidestep/goose-step distribution',async()=>{
  const m=scenario(1,'wide',8);
  const result=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(result.status,'COMPLETED',result.diagnostics.join(','));
  assert.equal(result.logHash,(await simulateMatch(m)).logHash);
  const skills=result.events.filter(e=>e.type==='SKILL');
  assert.ok(skills.some(e=>e.payload.move==='SIDE_STEP'&&Math.abs(e.payload.lane)===1));
  assert.ok(skills.some(e=>e.payload.move==='GOOSE_STEP'));
  const rows=[[],[]];
  for(const s of result.segments){
    const half=rows[s.period-1];
    for(const row of s.samples.slice(half.length?1:0)){
      const prev=half.at(-1);
      if(prev)for(let j=7;j<97;j+=3){
        if((row[j+2]&8192)||(prev[j+2]&8192))continue;
        assert.ok(Math.hypot(row[j]-prev[j],row[j+1]-prev[j+1])<=1.9,'discontinuous player in V8');
      }
      half.push(row);
    }
  }
});

test('sidestep directionality, acceleration burst lean, and goose-step lift are distinct and finite',()=>{
  const model=buildAthlete('winger-11',11);
  const cutRight=poseAt({heading:0,speed:7,stride:1,action:'SIDE_STEP',age:.35,skillAge:.35,skillDir:1,carrier:true,model,tuck:1});
  const cutLeft=poseAt({heading:0,speed:7,stride:1,action:'SIDE_STEP',age:.35,skillAge:.35,skillDir:-1,carrier:true,model,tuck:-1});
  assert.ok(cutRight.neck[1]>cutLeft.neck[1]+4,'sidestep lean mirrors with cut direction');
  const stepBurst=poseAt({heading:0,speed:8.2,stride:2,action:'SIDE_STEP',age:.72,skillAge:.72,skillDir:1,carrier:true,model,tuck:1,driveOff:1});
  assert.ok(stepBurst.burst>.5&&stepBurst.neck[0]>cutRight.neck[0]+2,'post-step burst drives chest forward');
  const gooseHang=poseAt({heading:0,speed:3.2,stride:1,action:'GOOSE_STEP',age:.33,skillAge:.33,skillDir:1,carrier:true,model});
  const gooseBurst=poseAt({heading:0,speed:8.4,stride:2,action:'GOOSE_STEP',age:.82,skillAge:.82,skillDir:1,carrier:true,model,driveOff:1});
  assert.ok(gooseHang.lift>6&&gooseHang.neck[0]<0,'goose-step hitch suspends body upright/back');
  assert.ok(gooseBurst.lift<2&&gooseBurst.burst>.6&&gooseBurst.neck[0]>gooseHang.neck[0]+6,'goose-step burst pitches sharply forward');
});

test('fast playback cannot drag a boot through multiple skipped stance cycles',()=>{
  const model=buildAthlete('fast',14), speed=8;
  let prior,x=0;
  const cycle=model.stride*(1.15+.36*speed);
  for(const dt of [1/60,8/60,8/30,cycle/speed,1.4,5]){
    for(let i=0;i<80;i++){
      x+=speed*dt;
      const steps=plantFeet(prior,x,1,0,dt,model,.73);
      const pose=poseAt({steps,heading:0,speed,model,stride:steps.phase*2*Math.PI,action:'RUN',age:0});
      for(const f of steps.feet)assert.ok(Math.hypot(f.x-x,f.y-1)<1.55);
      for(const l of pose.limbs)assert.ok(Math.hypot(...l.toe)<18);
      prior=steps;
    }
  }
});
test('V8 archive reproduces its published event history',async()=>{
  assert.equal((await simulateMatch(scenario(0,'territory',8))).logHash,
    '1ba395e5325ddeee7d81098486fba6a7906dbed26aa2bf546edb2008ef18706f');
});
