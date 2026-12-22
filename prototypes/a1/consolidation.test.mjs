import {test} from 'node:test';
import assert from 'node:assert/strict';
import {corridor,compareOutlet,considerDrop,zone} from './match/reading.mjs';
const player=(x,y,vx=6)=>({x,y,vx,vy:0,speed:8,load:.1,acceleration:5,down:0,checked:0,skill:{kicking:15,goalKicking:15},profile:{decisions:14,flair:12}});
test('V13 · camino libre, relevo, cobertura, presión e intercepción en ambos sentidos',()=>{
  for(const sign of [1,-1]){
    const at=(x,y,v=6)=>player(sign===1?x:100-x,y,sign*v);
    const p=at(87,34),q=at(86,45),guard=at(92,34,-4),marked=at(87,45,-2);
    const evaluate=d=>compareOutlet(p,q,q,d,sign,10,corridor(p,d,sign,10),.63,true);
    assert.equal(corridor(p,[],sign,10).goal,true);
    assert.equal(evaluate([]).viable,false);
    assert.equal(evaluate([guard]).viable,true);
    assert.equal(evaluate([guard,marked]).viable,false);
    assert.equal(evaluate([guard,at(87,39,0)]).blocked,true);
    assert.equal(corridor(p,[{...guard,offside:true}],sign,10).goal,true);
  }
});
test('V13 · drop a distancia viable, presión, free kick, tanteador y sector',()=>{
  const p=player(74,35),c={range:26,gap:7,left:50,margin:-2,crosswind:2,phase:2};
  assert.ok(considerDrop(p,c));
  for(const x of [{restricted:true},{gap:2},{margin:-5},{range:50},{blocked:true}])assert.ok(!considerDrop(p,{...c,...x}));
  assert.deepEqual([12,33,50,60,86,96].map(zone),['EXIT','BUILD','HALFWAY','PRESS','FINISH','LINE']);
});
