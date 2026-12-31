import test from 'node:test';
import assert from 'node:assert/strict';
import {pursuit} from './match/unit.mjs';
import {strike} from './match/place-kick.mjs';
import {lifeCommand} from './club/life.mjs';
import {clubMedia,directorFor,archiveNotes} from './playable/club-media.mjs';
import {terrace} from './playable/ambience.mjs';
import {reaction} from './playable/body-language.mjs';

test('Cover tracks the crossing runner, holds the inside and respects unavailability in both directions',()=>{
  for(const sign of [-1,1]){
    const d={x:50+5*sign,y:34,vx:-2*sign,vy:0,down:0,checked:0,profile:{decisions:16},skill:{defense:17},
      load:.12,speed:8,brake:6,acceleration:5};
    const p={x:50,y:31,vx:2*sign,vy:5};
    const calls=[];
    const bound={...d};
    pursuit({sign,bound:new Set([bound])},[bound,{...d,down:11},{...d,offside:true},{...d,falseRead:{until:11}},
      d,{...d,x:50+8*sign,y:37},{...d,y:11}],p,10,(...args)=>calls.push(args));
    assert.equal(calls.length,2);
    const [[first,target,pace],[,help]]=calls;
    assert.equal(first,d);
    assert.ok(target.y>p.y&&target.y<38&&sign*(target.x-p.x)>0);
    assert.ok(pace<1&&help.x*sign>target.x*sign);
  }
});

test('Tee raises routine kicks but leaves lateral error, blocks, short range failures and drop model intact',()=>{
  const shot=(senior,kind='CONVERSION',x=65,r=.5,block=false)=>strike({x,y:35},1,
    {load:.25,skill:{kicking:12,goalKicking:14}},kind,()=>r,block,null,null,senior);
  assert.ok(shot(true).land.z>3&&shot(true).land.z>shot(false).land.z);
  assert.ok(shot(true,'PENALTY',65,.99).land.y>37.8);
  assert.equal(shot(true,'PENALTY',10,.12).impact,'SHORT');
  assert.equal(shot(true,'CONVERSION',65,.6,true).impact,'BLOCK');
  assert.deepEqual(shot(true,'DROP'),shot(false,'DROP'));
});

test('Edition marks all items in one immutable revision and prevents repeated writes',()=>{
  const before={revision:1,life:{clubs:{},articles:[{read:true},{read:false},{read:false}]}};
  const read=s=>lifeCommand(s,{},'home',{op:'readEdition',key:'',value:0});
  const next=read(before);
  assert.equal(next.revision,2);
  assert.ok(next.life.articles.every(a=>a.read));
  assert.equal(before.life.articles[1].read,false);
  assert.throws(()=>read(next),/LIFE_INVALID/);
});

test('Every first team has a dated coach and linked archive',()=>{
  assert.equal(Object.keys(clubMedia).length,14);
  for(const id of Object.keys(clubMedia)){
    const [name,year,url]=directorFor(id);
    assert.ok(name&&[2026,2027].includes(year),id);
    assert.match(url,/^https:\/\//);
    assert.match(archiveNotes[id.slice(5,-6)][1],/^https:\/\//);
  }
});

test('Crowd layers have deterministic variation, output headroom and separate reactions',async()=>{
  const drums=await terrace(5);
  assert.deepEqual(drums,await terrace(5));
  for(const layer of [drums,await terrace(5,true)]){
    assert.ok(layer.some(x=>Math.abs(x)>.1));
    assert.ok(layer.every(x=>Math.abs(x)<.9));
  }
  const beat={diff:-5,last:{type:'SCORE',side:1,period:1,time:4100}};
  assert.ok(reaction(beat,4500,1,1).level>reaction(beat,4500,1,0).level);
});
