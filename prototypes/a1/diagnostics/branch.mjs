import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {book,freshPractice,validBook} from '../match/strategy.mjs';
import {emptyLibrary,template} from '../match/playbook.mjs';
const m=scenario(2,'balanced',13);
const b=book(),move=template(2,1);
move.forks={1:{routes:structuredClone(move.routes),actions:[[12,0,15,5,30,0,0,1,2]]}};
b.library={...emptyLibrary(),moves:[move],next:2,focus:1};
assert.ok(validBook(b));
m.coaching=[b,book()].map(book=>({book,changes:[],practice:freshPractice()}));
const r=await simulateMatch(m,{capture:true,continuous:true});
assert.equal(r.status,'COMPLETED');
const branches=r.phases.filter(p=>p.steps?.some(a=>a.level===1));
const sent=branches.filter(p=>p.steps.some(a=>a.level===1&&a.sent!=null));
const received=branches.filter(p=>p.steps.some(a=>a.level===1&&a.received!=null));
console.log({log:r.logHash,branches:branches.length,sent:sent.length,received:received.length});
for(const p of branches){
  const idx=p.steps.findIndex(a=>a.level===1),prior=p.steps[idx-1];
  assert.ok(prior.branch&&prior.received!=null&&prior.received<=p.steps[idx].at);
  assert.equal(prior.to,12);
  assert.equal(p.steps[idx].actor,12);
}
assert.ok(received.length>0);
