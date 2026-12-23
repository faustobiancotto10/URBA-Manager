import test from 'node:test';
import assert from 'node:assert/strict';
import {book,validBook,validChanges,chooseLine,newSet,observe,resolve,freshPractice} from './match/strategy.mjs';
import {template,emptyLibrary,validLibrary,common,rehearse,pickMove,transfer} from './match/playbook.mjs';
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
