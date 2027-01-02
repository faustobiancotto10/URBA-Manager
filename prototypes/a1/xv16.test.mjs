import test from 'node:test';
import assert from 'node:assert/strict';
import {exchange,steer,recoverAfterMiss,closeSeam} from './match/contact.mjs';
import {matchCaptain} from './match/penalty.mjs';
import {scrumPack} from './match/set-play.mjs';
import {adaptation,learn,roleProfile} from './players/positions.mjs';
import {technical} from './players/ratings.mjs';
import {setup} from './diagnostics/balance.mjs';

const athlete=(width,agility)=>({x:0,y:0,vx:6,vy:0,load:.05,speed:8,brake:6,acceleration:5,
  profile:{balance:12,agility,decisions:14},skill:{defense:13,carry:13,kicking:14,goalKicking:14},
  build:{height:1,width}});
test('XV16 braking and redirection share traction, larger athletes carry momentum',()=>{
 const prop=athlete(1.3,9),wing=athlete(.93,16);
 for(const p of [prop,wing])steer(p,0,7,.2,1);
 assert.ok(prop.vx>wing.vx&&prop.vy<wing.vy&&wing.vx>0);
 const fresh=athlete(1,14),tired={...fresh,load:.65};
 for(const p of [fresh,tired])steer(p,-6,0,.2,1);
 assert.ok(tired.vx>fresh.vx);
});
test('XV16 impulse changes with relative motion and a clip preserves continuity',()=>{
 const p=athlete(1.2,12),q={...athlete(1,14),x:1,vx:-4};
 const hit=exchange(p,q,1);
 assert.ok(hit.impulse>exchange(p,{...q,vx:5},1).impulse);
 assert.ok(hit.edge>exchange(p,{...q,build:{height:1,width:1.4}},1).edge);
 assert.equal(recoverAfterMiss(p,q,hit,10,1),'PARTIAL');
 assert.ok(p.vx>0&&p.vx<6&&q.checked>10);
});
test('XV16 a connected defender protects the seam without pulling in the sweeper',()=>{
 const p={...athlete(1,14),y:30},job={job:'line'};
 const plan={sign:1,press:{y:36},defence:new Map([[p,job]])};
 let count=0;
 for(const role of ['line','safety']){
   job.job=role;
   closeSeam(plan,p,athlete(1,15),{x:60,y:35},4,.8,(_,target)=>{count++;assert.ok(target.y>30&&target.y<35)});
 }
 assert.equal(count,1);
});
test('XV16 late score and range alter the decision before the strike',()=>{
 const read=(x,score)=>matchCaptain({point:{x,y:35},sign:1,kicker:athlete(1,14),score,left:100,
   tactic:{kickBias:.5,carryBias:.5,pace:.5},attack:[],defence:[],history:{lines:2,throws:3,drive:0,scrum:0,tick:0},
   wind:{x:0,y:0},tries:0,random:()=>.5});
 assert.notEqual(read(75,-5),'GOAL');
 assert.equal(read(75,2),'GOAL');
 assert.notEqual(read(43,-2),'GOAL');
});
test('XV16 manual swap keeps natural build and scrum qualifications separate',()=>{
 const m=setup(0,16),team=m.input.teams.find(t=>t.teamId===m.pins.homeTeamId);
 const starters=team.starters.map(p=>p.playerId),bench=team.bench.map(p=>p.playerId);
 [starters[0],starters[13]]=[starters[13],starters[0]];
 const next=setup(0,16,'league',false,{starters,bench});
 const snap=next.input.snapshots.find(s=>s.playerId===starters[0]);
 assert.deepEqual(snap.eligiblePositions,[14,1]);
 assert.deepEqual(snap.frontRowEligibility,[]);
 assert.ok(snap.attributes.carry<m.input.snapshots.find(s=>s.playerId===starters[0]).attributes.carry);
 const pack=starters.map((id,i)=>({id,skill:{ruck:10},slot:i+1,qualified:next.input.snapshots.find(s=>s.playerId===id).frontRowEligibility.includes(i+1)}));
 assert.ok(scrumPack(pack,new Map()).uncontested);
 assert.throws(()=>setup(0,15,'league',false,{starters,bench}),/MANAGER_POSITION/);
});
test('XV16 role learning is local and centre correction preserves quality',()=>{
 const attributes={carry:13,defense:14,passing:10,kicking:8,goalKicking:7,ruck:13};
 const p={playerId:'flanker',overall:85,position:6,attributes,versatility:44};
 const rating=n=>adaptation(p,n).effective;
 const old=rating(13),other=rating(10);
 assert.ok(rating(7)>rating(8)&&rating(8)>old&&old>other);
 learn(p,13,400);
 assert.ok(rating(13)>old&&rating(10)===other&&rating(6)===85);
 const g=roleProfile({...p,position:10,playerId:'urba-san-cirano-first-x22'});
 assert.equal(g.position,12);
 assert.ok(Math.abs(technical(12,g.attributes)-technical(10,attributes))<.001);
});
test('XV16 targeted practice persists on replay without granting front-row eligibility',async()=>{
 const {MANIFEST,createCareerInitial,transition,createVerifier}=await import('./career/career.mjs');
 const {initialEnvelope,prepareCommand,prepareNext}=await import('./persistence/envelope.mjs');
 const teamId='fictional-club-02-first',universeId='training16';
 const b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({
   edition:{clubCount:4,universeId},seed:'00112233445566778899aabbccddeeff',constraints:[],managedTeamId:teamId
 }));
 const playerId=Object.values(b.state.cycle.players).find(p=>p.teamId===teamId&&p.position>8&&!p.blockedTrainingDays.includes(1)).playerId;
 const plan={focus:'DEFENSE',minutes:60,playerId,slot:1};
 const prepared=await prepareCommand({universeId,commandId:'train',expectedRevision:0,type:'TRAIN',payload:{day:1,plan}});
 const decision=await transition(b,prepared.command);
 assert.ok(decision.accepted);
 const {envelope}=await prepareNext(b,prepared,decision,MANIFEST);
 const p=envelope.state.cycle.players[playerId];
 assert.ok(p.positionXP[1]>0);
 assert.deepEqual(p.frontRowEligibility,[]);
 await createVerifier()(envelope);
});

test('Conversion: two chasers wait independently, the captain and neighbours stay linked',async()=>{
 const {simulateMatch}=await import('./match/engine.mjs');
 const {trackedMotion}=await import('./playable/match-motion.mjs');
 const m=setup(0,'16b','pair-coached',true);
 const match=await simulateMatch(m,{capture:true,continuous:true});
 const directions=new Set();
 let waits=0,runs=0;
 for(const clip of match.segments)for(const s of trackedMotion(clip).samples){
  const h=s.motion?.huddle;
  if(!h)continue;
  const goal=h.x>50?100:0,sign=goal?1:-1;
  const team=s.dots.filter(p=>!p.absent&&p.key.startsWith(h.side+'-'));
  const locate=n=>team.find(p=>p.number===n);
  assert.equal(h.chasers.length,2);
  assert.equal(new Set([...h.chasers,...h.ring]).size,team.length);
  assert.ok(locate(h.ring[0]).captain);
  const tick=s.playMs/200;
  if(tick===h.run-1){
   directions.add(sign);waits++;
   const mates=h.ring.map(locate);
   for(const [i,p] of mates.entries()){
    const q=mates[(i+1)%mates.length];
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<1.16);
   }
   for(const p of h.chasers.map(locate))assert.ok((p.x-goal)*sign>=0&&(p.x-goal)*sign<.5);
  }
  if(tick===h.run+4){
   runs++;
   for(const p of h.chasers.map(locate))assert.ok((p.x-goal)*sign<0);
   for(const p of h.ring.map(locate))assert.ok((p.x-goal)*sign>1.8);
  }
 }
 assert.equal(directions.size,2);
 assert.equal(waits,runs);
});
