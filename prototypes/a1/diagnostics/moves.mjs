import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {book,preset,freshPractice,validBook} from '../match/strategy.mjs';
import {emptyLibrary,template} from '../match/playbook.mjs';
const moveLogs=new Map();
for(const i of [1,2,3].filter(i=>!process.argv[2]||i===Number(process.argv[2]))){
  const m=scenario(i,'balanced',13);
  const compiler=process.env.COMPILER==='1'?1:2;
  const b=book(),move=template(i,1,0,compiler);
  b.library={...emptyLibrary(),v:compiler,moves:[move],next:2,focus:1};
  assert.ok(validBook(b));
  m.coaching=[b,book()].map(book=>({book,changes:[],practice:freshPractice()}));
  for(const config of ['base','same','mirror','trained','blitz']){
    if(i===3)m.seed=(710).toString(16).padStart(32,'0');
    move.side=config==='mirror'?-1:1;
    const c=m.coaching[0];
    c.work=config==='trained'?{1:{together:100,players:Object.fromEntries(m.input.teams.flatMap(t=>t.starters.map((p,n)=>[p.playerId,{skill:100,role:n+1}])) )}}:{};
    if(config==='blitz')m.coaching[1].book.plans[0]={...preset(2),system:1};
    const r=await simulateMatch(m,{capture:true,continuous:true});
    assert.equal(r.status,'COMPLETED',r.diagnostics);
    const calls=r.phases.filter(p=>p.move);
    const steps=calls.flatMap(p=>p.steps);
    for(const p of calls){
      assert.ok(p.finished||p.abort);
      for(const [j,a] of p.steps.entries()){
        if(j)assert.ok(p.steps[j-1].received!=null);
        if(a.received!=null){
          assert.equal(r.events[a.received].type,'RECEPTION');
          assert.equal(r.events[a.received].payload.receiverId,r.events[a.sent].payload.targetId);
        }
      }
    }
    if(config==='base')moveLogs.set(i,r.logHash);
    if(config==='same')assert.equal(r.logHash,moveLogs.get(i));
    if(config==='mirror')assert.notEqual(r.logHash,moveLogs.get(i));
    console.log(JSON.stringify({i,config,log:r.logHash,calls:calls.length,started:calls.filter(p=>p.started!=null).length,finished:calls.filter(p=>p.finished).length,delays:calls.reduce((n,p)=>n+(p.delay??0),0),sent:steps.filter(a=>a.sent!=null).length,received:steps.filter(a=>a.received!=null).length,variants:steps.filter(a=>a.branch).length,causes:[...new Set(calls.map(p=>p.abort).filter(Boolean))]}));
  }
}
