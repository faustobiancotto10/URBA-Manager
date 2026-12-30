import test from 'node:test';
import assert from 'node:assert/strict';
import {followThrough,buildAthlete,poseAt} from './playable/athlete.mjs';
import {paintGround} from './playable/ground.mjs';

test('release follows the correct arm through a turn and cannot drag feet or the ball',()=>{
  const model=buildAthlete('wing',11);
  const arm=(action,heading)=>poseAt({model,action,heading,stride:1,speed:4,age:.1,sidePass:1,carrier:false});
  const prior=arm('PASS',Math.PI),snapshot=structuredClone(prior);
  const current=arm('RUN',0),target=structuredClone(current);
  followThrough(current,prior,0);
  for(const l of current.limbs){
    const from=prior.limbs.find(item=>item.side===l.side);
    for(const axis of [0,1])assert.ok(Math.abs(l.hand[axis]-l.shoulder[axis]-from.hand[axis]+from.shoulder[axis])<1e-8);
    assert.deepEqual(l.toe,target.limbs.find(item=>item.side===l.side).toe);
  }
  assert.deepEqual(current.grip,target.grip);
  assert.deepEqual(prior,snapshot);
  const settled=arm('RUN',0);
  followThrough(settled,prior,.18);
  assert.deepEqual(settled,target);
});

test('venue stays registered in metres for lateral and both conversion cameras',()=>{
  const map={width:1520,height:1020};
  for(const project of [({x,y})=>[x*18+y*1.53,y*12.96],({x,y})=>[50+y*8,230-x*5],({x,y})=>[300-y*16,17+x*9]]){
    let matrix;
    const c={save(){},restore(){},drawImage(layer){assert.equal(layer,map)},transform(...args){matrix=args}};
    paintGround(c,project,map);
    const [a,b,cx,d,e,f]=matrix;
    for(const [x,y] of [[0,0],[22,15],[100,70]]){
      const u=(x+26)*10,v=(y+16)*10;
      const [X,Y]=project({x,y});
      assert.ok(Math.abs(a*u+cx*v+e-X)<1e-8&&Math.abs(b*u+d*v+f-Y)<1e-8);
    }
  }
});
