import test from 'node:test';
import assert from 'node:assert/strict';
import {book,validBook,validChanges,chooseLine,newSet,observe,resolve,freshPractice} from './match/strategy.mjs';
import {allocation,share,pairPractice,joint,maintain,template,emptyLibrary,validLibrary,common,rehearse,pickMove,transfer} from './match/playbook.mjs';
import {simplify,ideal} from './playable/board.mjs';
import {lineCall} from './match/set-play.mjs';
function system(){
  const b=book();
  b.library={...emptyLibrary(),focus:1,next:4,moves:[1,2,3].map(i=>template(i,i))};
  return b;
}
test('bounded library, ideal possession, branch and return cannot teleport a pass',()=>{
  const b=system(),l=b.library,[cross,skip,loop]=l.moves;
  assert.ok(validBook(b));
  for(const [m,n] of [[cross,13],[skip,13],[loop,10]]){
    assert.equal(ideal(m,0).owner,9);assert.equal(ideal(m,.14).owner,0);assert.equal(ideal(m,6).owner,n);
    assert.equal(ideal(m,.55).owner,10);
  }
  assert.equal(ideal(loop,1.35).owner,12);
  assert.equal(common(cross,{...cross,name:'Nuevo'}),100);
  const edit=structuredClone(skip);edit.actions[1][2]=15;assert.ok(common(skip,edit)<100);
  assert.ok(!validLibrary({...l,moves:[skip,skip]}));
  assert.ok(!validLibrary({...l,moves:[{...loop,name:'<img>'}]}));
  cross.actions[1][0]=13;assert.ok(!validBook(b));
});
test('freehand simplification retains endpoints, intended corner and locked node',()=>{
  const path=[[0,0],[1,0],[2,0,5,1,0,1],[3,0],[6,0],[6,4]];
  assert.deepEqual(simplify(path,1),[path[0],path[2],path[4],path[5]]);
});
test('lineout alternatives respect zone, missing jumper and thrower. Manual override expires on release',()=>{
  const b=system(),p=b.plans[0];
  p.set={...newSet(),calls:[[1,1,2,1,1,4,2,1],[2,2,1,2,2,4,3,2]]};
  assert.ok(validBook(b));
  const pack=Array.from({length:8},(_,i)=>({slot:i+1,build:{height:1},load:0,
    skill:{carry:10,passing:10},profile:{balance:10,decisions:10}}));
  assert.equal(chooseLine(p,20,pack,0),p);
  const chosen=chooseLine(p,86,pack.filter(q=>q.slot!==4),0);
  assert.equal(chosen.jumper,2);
  const call=lineCall(pack,structuredClone(pack),{x:86,y:3},1,{...chosen,f:freshPractice()[0]},()=>.5);
  assert.equal(call.hook.slot,1);assert.equal(call.move,'SHIFT_BACK');
  assert.equal(new Set([call.hook,...call.groups[0]]).size,8);
  p.set.calls[1][7]=3;p.set.calls[1][3]=5;assert.ok(!validBook(b));
  const c={book:book(),practice:freshPractice(),changes:[[1,16,2],[1,40,0,null]]};
  assert.ok(validChanges(c.changes));
  const base={carryBias:.5,pace:.5,kickBias:.5,width:.5,defensivePressure:.5};
  const at=tick=>resolve(c,base,{period:1,tick,field:55,margin:0,left:200,numbers:0,source:'RUCK'});
  assert.equal(at(39).index,2);assert.equal(at(40).index,0);
});
test('observations require a complete sample. No call without context or on consecutive phases',()=>{
  const o={count:0,wide:0,kicks:0,passes:0};
  for(let i=0;i<39;i++)observe(o,'PASS',35,40);
  assert.ok(!o.read);
  observe(o,'PASS',35,40);assert.equal(o.read,'Presión al 10');
  for(let i=0;i<40;i++)observe(o,'KICK',35,40);
  assert.equal(o.read,'Fondo');
  const c={book:system()},t={index:0};
  assert.equal(pickMove(c,t,'SCRUM',45,2,0,2),undefined);
  assert.equal(pickMove(c,t,'RUCK',45,2,0,2).id,2);
  assert.notEqual(pickMove(c,t,'RUCK',45,2,2,0).id,2);
});
test('attendance and changes carry over individual rehearsal only where appropriate',()=>{
  const c={book:system()};
  const squad=[9,10,11,12,13,14,15,10].map((position,i)=>({position,playerId:'p'+i,trainingMinutes:i===7?0:60}));
  const prior=Object.fromEntries(squad.map(p=>[p.playerId,{trainingMinutes:0}]));
  rehearse(c,squad,prior,4,.2);
  const row=c.work[1];assert.equal(row.minutes,60);assert.equal(row.players.p1.skill,12);assert.equal(row.players.p7.skill,0);
  const next=structuredClone(c.book);next.library.moves[0].version++;
  next.library.moves[0].actions[2][2]=14;
  assert.ok(transfer(c,next).work[1].players.p1.skill<12);
  assert.equal(row.players.p1.skill,12);
});

import {curve,lengthOf,routeAt} from './match/playbook.mjs';
test('a curved path respects speed, both endpoints and waits; old routes remain linear',()=>{
  const a=[0,0,5,0,0,0],b=[10,0,5,0,3,0,3],r=[a,b];
  const len=lengthOf(a,b);
  assert.ok(len>10);
  assert.equal(curve(a,b)[6][1],3);
  assert.equal(routeAt(r,.2).x,0);
  assert.equal(routeAt(r,.31+len/5).x,10);
  for(let i=1;i<=40;i++){
    const u=routeAt(r,(i-1)*.1),v=routeAt(r,i*.1);
    assert.ok(Math.hypot(u.x-v.x,u.y-v.y)<=.500001);
  }
  assert.equal(routeAt([a,b.slice(0,6)],1.3).x,5);
});
test('a nested variant starts with its own receiver and cannot be replayed as compiler 1',()=>{
  const l=system().library,m=l.moves[1];
  const branch={routes:structuredClone(m.routes),actions:[[12,0,14,5,30,0,15,0,2]]};
  m.forks={1:branch};
  branch.forks={0:{routes:structuredClone(m.routes),actions:[[15,0,10,7,24,0,0,0,1]]}};
  assert.ok(validLibrary(l));
  assert.ok(!validLibrary({...l,v:1}));
  assert.equal(ideal(branch,0,12).owner,12);
  branch.forks[0].actions[0][0]=12;
  assert.ok(!validLibrary(l));
  assert.ok(validLibrary({...emptyLibrary(),v:1,next:2,moves:[template(3,1,0,1)]}));
});

test('split sessions conserve minutes and pair practice requires both players',()=>{
  const parts=allocation([[5,50],[4,25],[0,25]]);
  for(let n=0;n<=120;n++)assert.equal(parts.reduce((s,_,i)=>s+share(n,parts,i),0),n);
  for(const bad of [7,-1,[[5,50],[5,50]],[[0,75],[1,24]],[[1,0],[2,100]],[[1,45.5],[2,54.5]]])
    assert.equal(allocation(bad),null);
  const pairs={};
  pairPractice(pairs,[{id:'a',minutes:30},{id:'b',minutes:45},{id:'c',minutes:0}],.2);
  assert.equal(joint(pairs,'b','a'),6);
  assert.equal(joint(pairs,'a','c'),0);
  assert.equal(Object.values(pairs)[0].minutes,30);
});
test('missing weeks reduce familiarity once, preserving historical minutes and v1',()=>{
  const row={players:{a:{skill:80}},pairs:{ab:{skill:40}},together:60,minutes:200,practiced:300};
  const c={book:system(),work:{1:row}};
  maintain(c,320);assert.equal(row.together,60);
  maintain(c,321);maintain(c,323);
  assert.deepEqual([row.together,row.players.a.skill,row.pairs.ab.skill,row.minutes],[57,76,38,200]);
  c.book.library.v=1;maintain(c,359);assert.equal(row.together,57);
});

test('v4 respects the active plan, the single repeated move and explicit compatible orders',()=>{
  const coach={book:system(),execution:4},t={index:0};
  const [move,other,off]=coach.book.library.moves;
  off.archived=true;
  other.plans[0]=0;
  const pick=(roll,request=0)=>pickMove(coach,t,'RUCK',45,4,move.id,request,()=>roll);
  for(const [priority,expected] of [0,45,76,94].entries()){
    move.plans[0]=priority;
    assert.equal(Array.from({length:100},(_,n)=>pick(n/100)).filter(Boolean).length,expected);
  }
  assert.equal(pick(.99,move.id),move);
  assert.equal(pick(.01,off.id),undefined);
  assert.equal(pick(.01,other.id),undefined);
  move.zone=4;
  assert.equal(pick(.01,move.id),undefined);
  move.zone=0;
  other.plans[0]=3;
  assert.equal(pick(.05),move);
  assert.equal(pick(.5),other);
  coach.execution=3;
  assert.equal(pick(.05),undefined);
});
