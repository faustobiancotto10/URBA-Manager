import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {book,freshPractice} from '../match/strategy.mjs';
import {emptyLibrary,template,rehearse} from '../match/playbook.mjs';
const [v=3,level=70,seed=710,side=1,fixture=3]=process.argv.slice(2).map(Number);
for(const i of process.env.ONLY?[+process.env.ONLY]:[1,2,3]){
 const m=scenario(fixture,'balanced',13),b=book(),move=template(i,1);
 m.seed=seed.toString(16).padStart(32,'0');move.side=side;
 b.library={...emptyLibrary(),moves:[move],next:2,focus:1};
 m.coaching=[b,book()].map(book=>({book,changes:[],practice:freshPractice()}));
 const c=m.coaching[0];
 if([3,4].includes(v))c.execution=v;
 c.work={1:{together:level,players:Object.fromEntries(m.input.teams.flatMap(t=>t.starters.map((p,n)=>[p.playerId,{skill:level,role:n+1}])))}};
 if(process.env.SESSIONS){
   delete c.work;
   const group=m.input.teams.find(t=>t.teamId===m.pins.homeTeamId).starters;
   const prior=Object.fromEntries(group.map(p=>[p.playerId,{trainingMinutes:0}]));
   for(let day=1;day<=Number(process.env.SESSIONS);day++)
     rehearse(c,group.map((p,i)=>({...p,position:i+1,trainingMinutes:60})),prior,day,.18);
   assert.ok(c.work[1].minutes===60*Number(process.env.SESSIONS));
 }
 const r=await simulateMatch(m);
 assert.equal(r.status,'COMPLETED',r.diagnostics);
 const calls=r.phases.filter(p=>p.move),starts=calls.filter(p=>p.started!=null),ends=starts.filter(p=>p.finished&&p.steps.length===move.actions.length),causes={};
 for(const p of calls){
   const n=p.steps.filter(a=>a.received!=null).length;
   if(p.started!=null&&p.abort){const k=n+' '+p.abort;causes[k]=(causes[k]??0)+1}
   if(ends.includes(p))assert.equal(n,move.actions.length);
   for(const a of p.steps)if(a.received!=null){
     assert.equal(r.events[a.received].type,'RECEPTION');
     assert.equal(r.events[a.received].payload.receiverId,r.events[a.sent].payload.targetId);
   }
 }
 console.log(JSON.stringify({i,v,level:c.work[1].together,seed,side,fixture,eligible:r.phases.filter(p=>p.side===0&&p.index===0&&p.source==="RUCK").length,calls:calls.length,starts:starts.length,finished:ends.length,primary:ends.filter(p=>!p.steps.some(a=>a.branch)).length,causes}));
}
