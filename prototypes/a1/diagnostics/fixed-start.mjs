import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {book,freshPractice} from '../match/strategy.mjs';
import {emptyLibrary,template} from '../match/playbook.mjs';
const [execution=5,origin=2,wing=14,offset=15,side=1]=process.argv.slice(2).map(Number);
const m=scenario(3,'balanced',13),b=book(),move=template(1,1);
move.origin=origin;move.side=side;move.plans[0]=3;
move.routes[wing-9]=[[offset,12,6,0,0,0],[offset+2,5,6,0,0,0]];
move.actions[2][2]=wing;
b.library={...emptyLibrary(),moves:[move],next:2,focus:1};
m.coaching=[b,book()].map(book=>({book,changes:[],practice:freshPractice()}));
m.coaching[0].execution=execution;
const r=await simulateMatch(m,{capture:true,continuous:true});
assert.equal(r.status,'COMPLETED',r.diagnostics);
const calls=r.phases.filter(p=>p.move);
const starts=calls.filter(p=>p.started!=null).length;
console.log({execution,origin,wing,offset,side,calls:calls.length,starts,hash:r.logHash});
assert.ok(calls.length);
if(execution===5&&origin!==1)assert.ok(starts>calls.length/2);
let worst=0;
for(const p of calls){
 const seg=r.segments.find(s=>s.period===p.period&&(s.startMs??s.samples[0][6])<=p.tick*200&&(s.startMs??s.samples[0][6])+s.samples.length*200>p.tick*200);
 const row=seg?.samples[p.tick-(seg.startMs??seg.samples[0][6])/200];
 const at=n=>row?.slice(7+3*(n-1),9+3*(n-1));
 if(origin===1){assert.equal(p.setup,undefined);continue}
 if(execution===4)continue;
 assert.equal(p.setup.length,6);
 for(const [i,[x,y]] of p.setup.entries()){
   const [ax,ay]=at(i+10);
   worst=Math.max(worst,Math.hypot(ax-x,ay-y));
 }
 const y=at(9)[1],dy=at(wing)[1]-y;
 if(Math.abs(y-35)>.3){
   const way=(y<35?1:-1)*side,room=way>0?69-y:y-1;
   const width=Math.max(...move.routes.map(r=>r[0][0]));
   const expected=way*offset*Math.min(1,room/width);
   assert.ok(Math.abs(dy-expected)<.5,JSON.stringify({y,dy,expected,tick:p.tick}));
 }
}
console.log({worst});assert.ok(worst<.5);
