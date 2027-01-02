import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restartFault,restartOption,legalThrow,quickPair,specialistFor,scrumPack} from './match/set-play.mjs';

test('V13 · salida corta, diez justos, pelota jugada, viento y elección de sanción',()=>{
  for(const kind of ['KICKOFF','SCORE_RESTART']){
    assert.equal(restartFault(kind,59.99),'RESTART_SHORT');
    assert.equal(restartFault(kind,60),null);
    assert.equal(restartFault(kind,58,{played:true}),null);
    assert.equal(restartFault(kind,59,{reached:true}),null);
    assert.equal(restartFault(kind,65,{touch:true}),'RESTART_TOUCH');
  }
  assert.equal(restartFault('GOAL_DROP',5),'RESTART_SHORT');
  assert.equal(restartFault('DROP_22',22.1),null);
  assert.equal(restartOption('RESTART_SHORT',1,.7,.8,true),'SCRUM');
  assert.equal(restartOption('RESTART_SHORT',-2,.7,.8,true),'RETAKE');
  assert.equal(restartOption('RESTART_TOUCH',-2,.7,.8,false),'LINEOUT');
  assert.equal(restartOption('RESTART_TOUCH',1,.7,.8,true),'QUICK_THROW');
});

test('V13 · tiro rápido desde ambos laterales, cinco metros, pelota original y riesgo',()=>{
  const at=(x,y)=>({x,y,down:0,checked:0});
  for(const sign of [1,-1])for(const y of [0,70]){
    const from=at(40,y),to=at(40-2*sign,y===0?5:65);
    assert.ok(legalThrow(40,from,to,sign));
    for(const issue of [{formed:true},{sameBall:false},{otherTouch:true}])
      assert.ok(!legalThrow(40,from,to,sign,issue));
    assert.ok(!legalThrow(40-sign,from,to,sign));
    assert.ok(!legalThrow(40,from,{...to,x:40+sign},sign));
    assert.ok(!legalThrow(40,from,{...to,y:y?65.1:4.9},sign));
    assert.equal(quickPair(40,from,sign,[from,to],[],10).receiver,to);
    assert.equal(quickPair(40,from,sign,[from,to],[to],10),null);
  }
});

test('V13 · una baja exige especialista habilitado o scrum sin disputa de ocho',()=>{
  const bench=new Map([['hook',new Set([2])],['prop',new Set([1])]]);
  const snapshots=new Map([['hook',{frontRowEligibility:[2]}],['prop',{frontRowEligibility:[1]}]]);
  assert.equal(specialistFor(1,bench,snapshots),'prop');
  assert.equal(specialistFor(3,bench,snapshots),null);
  const group=Array.from({length:14},(_,i)=>({slot:i+2,id:i===4?'prop':String(i),skill:{ruck:i}}));
  const pack=scrumPack(group,new Map());
  assert.ok(pack.uncontested);
  assert.equal(new Set(pack.bySlot.values()).size,8);
  const contested=scrumPack(group,new Map([['prop',{front:1}]]));
  assert.ok(!contested.uncontested);
  assert.equal(contested.bySlot.get(1).id,'prop');
  assert.ok(!contested.bySlot.has(6));
});

import {benchUse} from './playable/desk.mjs';
test('V13 · la cobertura no consume el cambio y el especialista puede volver por el titular',()=>{
  const change=(reason,...actorIds)=>({events:[{type:'SUBSTITUTION',teamId:'club',reason,actorIds}]});
  const frames=[change('FRONT_COVER','ala','pilar'),change('FRONT_RETURN','pilar','ala'),change('TACTICAL','titular','pilar')];
  assert.deepEqual(benchUse(frames,0,'club'),{temporary:new Set(['pilar']),enteredIds:new Set()});
  assert.deepEqual(benchUse(frames,1,'club'),{temporary:new Set(),enteredIds:new Set()});
  assert.deepEqual(benchUse(frames,2,'club'),{temporary:new Set(),enteredIds:new Set(['pilar'])});
  assert.equal(benchUse(frames,2,'rival').enteredIds.size,0);
});
