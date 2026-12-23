import test from 'node:test';
import assert from 'node:assert/strict';
import {book,preset,validBook,validChanges,trained,resolve,duty,routeCall,opposition,freshPractice} from './match/strategy.mjs';
const base={width:.5,pace:.5,kickBias:.5,carryBias:.5,defensivePressure:.5};
const state={period:1,tick:80,field:45,left:4000,numbers:0,margin:0,source:'RUCK'};
test('coaching validates three independent plans, roster duties and ordered live changes',()=>{
 const b=book();
 assert.ok(validBook(b));
 for(let i=0;i<8;i++){b.plans[0]=preset(i);assert.ok(validBook(b))}
 b.plans[0].jobs[0][0]=3;assert.ok(!validBook(b));
 assert.ok(validChanges([[1,31,2],[2,0,1]]));
 assert.ok(!validChanges([[2,0,1],[1,31,2]]));
 assert.ok(!validChanges([[1,4,3]]));
});
test('area, score, missing player and live order precedence, only at due tick',()=>{
 const c={book:book(),practice:freshPractice(),changes:[[1,81,1]]};
 c.book.rules=[2,0,0,3,2,3,3,2,3];
 const at=delta=>resolve(c,base,{...state,...delta});
 assert.ok(at({field:10}).kickBias>at({}).kickBias);
 assert.equal(at({field:80}).index,2);
 assert.equal(at({left:100,margin:-1,numbers:-1}).index,1);
 assert.equal(at({source:'TURNOVER'}).index,2);
 assert.equal(at({tick:81,field:80}).index,1);
 assert.equal(at({tick:80,field:80}).index,2);
 assert.ok(validBook(opposition(base,[],1).book));
});
test('changing a role reduces only its practice, routes need the relevant restart',()=>{
 const b=book(),before={book:structuredClone(b),practice:b.plans.map(()=>Array(7).fill(60))};
 b.plans[0].jobs[9][0]=3;
 assert.ok(duty(b.plans[0],10).pass<duty(before.book.plans[0],10).pass);
 assert.deepEqual(trained(before,b)[0],[60,60,42,60,60,60,60]);
 const t={...preset(),origin:1,trigger:2};
 assert.ok(routeCall(t,'SCRUM',82,2));assert.ok(!routeCall(t,'LINEOUT',82,2));assert.ok(!routeCall(t,'SCRUM',40,2));
});
