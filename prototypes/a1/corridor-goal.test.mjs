import test from 'node:test';
import assert from 'node:assert/strict';
import {corridor} from './match/reading.mjs';

test('la cobertura puede alcanzar la pelota en la última fracción de metro',()=>{
  for(const sign of [1,-1]){
    const start=sign===1?96:4;
    const runner={x:start,y:35,vx:8*sign,vy:0,speed:8,acceleration:5,load:0};
    const guard={...runner,x:sign===1?100:0,y:37.5,vx:0,down:0,checked:0};
    const read=corridor(runner,[guard],sign,10);
    assert.equal(read.goal,false);
    assert.equal(read.marker,guard);
    assert.equal(read.free,4);
    assert.equal(corridor(runner,[],sign,10).goal,true);
  }
});
