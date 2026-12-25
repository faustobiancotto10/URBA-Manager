import test from 'node:test';
import assert from 'node:assert/strict';
import {physical,crossing,savesTouch,ruling,defenceChoice,finishChoice,timing,makeSeparation,readMaul} from './match/world.mjs';
import {createBall3D,stepBall3D,strikeGrass,orient} from './match/ball-physics.mjs';
import {moveAthlete} from './match/spatial.mjs';
import {scenario} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';
import {trackedMotion,motionAt} from './playable/match-motion.mjs';

test('XV14 · origin, previous play and simultaneous grounding at both ends',()=>{
 for(const end of [0,100]){
   const side=end===100?1:0,attack=1-side,sign=end===100?-1:1;
   function rule(reason,action='KICK',own=false,played=false,delayed=false){
     const entry={side:own?side:attack,action,played,from:{x:42,y:29}};
     const r=ruling({end,defender:side,y:1,reason,entry,delayed});
     return [r.kind,r.side,r.where.x,r.where.y];
   }
   const scrum=['SCRUM',attack,end+sign*5,15],goal=['GOAL_DROP',side,end,35],drop=['DROP_22',side,end+sign*22,35];
   for(const reason of ['TOUCH_DOWN','HELD_UP','TOUCH_IN_GOAL','DEAD_LINE']){
     assert.deepEqual(rule(reason,'CARRY',true),scrum);
     assert.deepEqual(rule(reason,'CARRY'),goal);
     assert.deepEqual(rule(reason,'PENALTY_GOAL'),drop);
     assert.deepEqual(rule(reason,'DROP_GOAL'),drop);
   }
   assert.deepEqual(rule('TOUCH_DOWN'),goal);
   assert.deepEqual(rule('KNOCK_ON'),goal);
   assert.deepEqual(rule('DOUBT'),scrum);
   assert.deepEqual(rule('DEAD_LINE'),['SCRUM',side,42,29]);
   assert.deepEqual(rule('DEAD_LINE','KICK',false,true),goal);
   assert.deepEqual(rule('TOUCH_DOWN','RESTART'),['SCRUM',side,42,29]);
   assert.deepEqual(rule('TOUCH_DOWN','RESTART',false,false,true),goal);
 }
 const context={gap:3.6,closing:6,space:4,speed:7,decisions:10,load:0,kicking:14};
 assert.equal(defenceChoice(context),'GROUND');
 assert.equal(defenceChoice({...context,own:true}),'CLEAR');
 assert.equal(defenceChoice({...context,own:true,gap:.3}),'GROUND');
 assert.equal(defenceChoice({...context,gap:16}),'RUN');
});
test('XV14 · boundary interpolation, airborne retrieval and residual movement',()=>{
 const p={x:98,y:1,z:1},q={x:101,y:-1,z:1};
 assert.equal(crossing(p,q,true),null);
 assert.equal(crossing(p,q).kind,'TOUCH');
 assert.equal(crossing(p,q).t,.5);
 assert.equal(crossing(p,{...q,z:0},true).kind,'TOUCH_IN_GOAL');
 assert.equal(crossing(p,{x:104,y:1}),null);
 assert.equal(crossing(p,{x:111,y:1}).kind,'DEAD_LINE');
 assert(savesTouch({jumpInside:true,plane:true,held:false}));
 assert(!savesTouch({jumpInside:true,plane:true,held:true}));
 const ball=createBall3D({x:101,y:.1,vx:3,vy:-4});
 stepBall3D(ball,.2,{world:true,substeps:5});
 assert(ball.dead&&ball.y<0&&ball.vy<0&&ball.x>101);
 const old=ball.y;
 stepBall3D(ball,.2,{world:true});assert(ball.y<old);
 const runner={world:true,x:99.4,y:.1,vx:6,vy:-3,load:.1,profile:{acceleration:15},speed:8,acceleration:5};
 moveAthlete(runner,physical(105,-3),1);
 assert(runner.x>100&&runner.y<0&&runner.vy<0);
 const run=a=>{const r={...runner,vx:0,vy:0,acceleration:a};moveAthlete(r,physical(110,r.y),1);return r.vx};
 assert(run(4)<run(8)&&run(8)<8);
});
test('XV14 · orientation changes impact, energy decays, rolling reaches rest',()=>{
 const outcomes=[];
 for(const pitch of [-.72,.1,.8,1.54]){
   const b=createBall3D({x:99,y:12,z:0,vx:2,vy:0,vz:-10,spin:pitch,spinType:'WOBBLE'});
   const initial=orient(b).trans;
   strikeGrass(b,{firm:.7});assert.notEqual(b.rotation.trans,initial);
   assert(b.vx**2+b.vy**2+b.vz**2<104);
   outcomes.push([b.vx,b.vy,b.vz]);
   for(let i=0;i<120;i++)stepBall3D(b,.2,{world:true,substeps:5});
   assert.equal(b.phase,'REST');assert.equal(Math.hypot(b.vx,b.vy,b.vz),0);
 }
 assert(outcomes.some(x=>x[0]<0)&&outcomes.some(x=>x[0]>0));
 assert.equal(new Set(outcomes.map(x=>x[2])).size,4);
});
test('XV14 · swept bodies steer around each other, bound groups stay compact',()=>{
 const separate=makeSeparation();
 const body=(x,prevX)=>({build:{width:1},prevX,prevY:12,x,y:12,vx:5*(x-prevX),vy:0,down:0});
 const a=body(3,2),b=body(2,3);
 separate([a,b],1,'OPEN');
 assert(Math.abs(a.y-b.y)>.55);
 const c=body(2,2),d=body(2.51,2.51);
 separate([c,d],1,'MAUL',c,[c,d]);
 assert.equal(d.x,2.51);
});
test('XV14 · a legal drive, use it, unplayable, side entry by either side, obstruction',()=>{
 const person=(side,x,y=20,vx=0,vy=0)=>({side,x,y,vx,vy,load:0,slot:4,skill:{ruck:14},profile:{balance:12,decisions:10}});
 const p=person(0,10),a=person(0,9),d=person(1,11);
 const reset=()=>({p,bind:[a],resist:[d],members:[p,a,d],mark:{x:9},left:new Set(),joins:0,started:0});
 const c=reset();
 assert.equal(readMaul(c,1,5,[]),undefined);assert.equal(c.gain,1);
 c.halt=24;assert(readMaul(c,1,6,[]).release);
 a.x=10;c.halt=24;assert(readMaul(c,1,7,[]).scrum);a.x=9;
 for(const side of [0,1]){
   const q=person(side,10,21,0,-1);
   const call=readMaul(reset(),1,7,[q]);
   assert.equal(call.reason,'MAUL_SIDE');assert.equal(call.offender,q);
 }
 assert.equal(readMaul(reset(),1,7,[person(0,10.9,20,2)]).reason,'MAUL_BLOCK');
});
test('XV14 · ten contextual finishes have a finite delay to ground contact',()=>{
 const ctx={range:0,speed:0,gap:10,forward:5,edge:10,balance:13};
 for(const [style,action] of Object.entries({
   PLACE:{},RUN_IN:{speed:4},DIVE:{speed:6,range:.5},PRESSURE_DIVE:{speed:6,gap:2},CORNER:{edge:.6},
   CONTACT:{contact:true},REACH:{contact:true,range:.4},SLIDE:{speed:8},LOOSE:{loose:true},CENTRE:{centred:true}
 })){
   assert.equal(finishChoice({...ctx,...action}),style);
   assert(timing[style]>0&&timing[style]<=3);
 }
});
test('XV14 · real continuous tape carries hand release, flight, ground and restart events',async()=>{
 const m=scenario(0,'wide',13);
 m.input.phaseModel=m.pins.phaseModel='rugby-spatial-v14';
 m.input.seed='2c0'.padStart(32,'0');
 const r=await simulateMatch(m,{capture:true,continuous:true});
 assert.equal(r.status,'COMPLETED');
 const seen=new Set();
 let scores=0;
 for(const e of r.events){
   if(e.type==='SCORE'&&e.payload.kind==='TRY'){
     const p=e.payload;
     assert(p.ground&&(p.world.x<0||p.world.x>100));
     assert.equal(p.tick-p.begin,timing[p.finish]);
     assert(!seen.has(e.period+'/'+p.tick));seen.add(e.period+'/'+p.tick);
     scores++;
   }
 }
 assert(scores>0);
 const clip=r.segments.find(c=>Object.values(c.motion??{}).some(m=>m.line));
 const track=trackedMotion(clip);
 const i=track.samples.findIndex(s=>s.motion?.line);
 assert(i>0);
 const feed=track.samples[i],prep=track.samples[i-1];
 assert.equal(prep.motion.thrower,feed.motion.line.thrower);
 assert(prep.ball.y<0||prep.ball.y>70);
 assert.equal(prep.ball.height,2.12);
 assert.equal(motionAt(track,i*.2).motion.line.thrower,prep.motion.thrower);
 assert(track.samples[i+1].ball.height>feed.ball.height);
 assert(r.segments.some(c=>Object.values(c.motion??{}).some(m=>m.descent!=null)));
 assert(r.segments.some(c=>Object.values(c.motion??{}).some(m=>m.rotation)));
 assert(r.events.some(e=>e.type==='KICK_TOUCH'&&(e.payload.contact.y<0||e.payload.contact.y>70)));
 assert(r.events.some(e=>e.type==='RESTART'&&e.payload.kind==='GOAL_DROP'));
});
