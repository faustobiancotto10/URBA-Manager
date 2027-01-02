import test from 'node:test';
import assert from 'node:assert/strict';
import {activeShout,shouts,book,validChanges,resolve,freshPractice} from './match/strategy.mjs';
import {planPhase} from './match/collective.mjs';
import {tracks,rotation,tryGain} from './playable/ambience.mjs';
import {readFileSync} from 'node:fs';

const base={width:.5,pace:.5,kickBias:.5,carryBias:.5,defensivePressure:.5};
const state={period:1,tick:90,source:'RUCK',margin:0,field:40,left:3800,numbers:0};
const coach=changes=>({book:book(),practice:freshPractice(),changes});
const command=i=>[1,90,0,null,0,i];
const shout=i=>resolve(coach([command(i)]),base,state);

test('Live calls respect existing automatic and manual plans, tick and half boundaries',()=>{
  const b=coach([command(0)]),saved=structuredClone(b.book);
  b.book.rules[1]=2;
  const at=(tick,period=1)=>resolve(b,base,{...state,tick,period});
  assert.strictEqual(at(89).direction,at(1590).direction);
  assert.equal(at(90).direction,2);
  assert.equal(at(1589).direction,2);
  assert.equal(at(90).index,1);
  assert.equal(activeShout(command(0),2,0),null);
  assert.deepEqual(b.book.plans,saved.plans);
  const custom={...saved.plans[2],width:3};
  b.changes=[[1,90,2,custom,0,0],[1,160,2,custom,0,1],[1,210,2,custom]];
  assert(validChanges(b.changes));
  assert(at(92).width<at(210).width&&at(170).width>at(210).width);
  assert.equal(at(210).width,resolve(coach([[1,210,2,custom]]),base,{...state,tick:210}).width);
  assert(!validChanges([command(-1)]));
  assert(!validChanges([command(shouts.length)]));
  assert(!validChanges([[1,90,2,null,1,0]]));
});

test('Blind side calls change actual lanes, but the touchline still matters',()=>{
  const group=Array.from({length:15},(_,i)=>({slot:i+1,x:45,y:30,speed:7,down:0,checked:0,load:0,
    profile:{vision:12,decisions:12},skill:{passing:12}}));
  const lane=(y,i)=>planPhase(group,[],{x:50,y},1,shout(i),90,null,true,true,10).way;
  assert.equal(lane(22,0),-1);
  assert.equal(lane(22,1),1);
  assert.equal(lane(50,0),1);
  assert.equal(lane(6,0),1);
  assert(shout(2).carryBias>shout(1).carryBias);
  assert(shout(3).pace>shout(4).pace);
  assert(shout(5).kickBias>shout(3).kickBias);
  assert(shout(6).defensivePressure>shout(7).defensivePressure);
  assert.equal(shout(7).deep,2);
});

test('All eight new tracks rotate with the original two and the cheer is a separate layer',()=>{
  assert.equal(new Set(tracks).size,10);
  const previous=rotation(-1,()=>.93).at(0);
  const list=rotation(previous,()=>.93);
  assert.notEqual(list[0],previous);
  assert.deepEqual(new Set(list.map(i=>tracks[i])),new Set(tracks));
  for(const id of [...tracks,'try']){
    const data=readFileSync(new URL('./playable/media/tribuna-'+id+'.mp3',import.meta.url));
    assert.ok(data.length>30000);
    assert.equal(data.toString('ascii',0,3),'ID3');
  }
  const gate={local:750,visitors:750,total:1500};
  assert(tryGain(gate,0)>tryGain(gate,1));
  assert.equal(tryGain({...gate,neutral:true},0),tryGain(gate,1));
});
